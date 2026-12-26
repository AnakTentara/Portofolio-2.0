const RUST_BASE = process.env.EH_RUST_URL || 'http://127.0.0.1:25101';

async function postRust(path, body, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${RUST_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Rust ${path} HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getRust(path, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${RUST_BASE}${path}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Rust ${path} HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function health() {
  try {
    return await getRust('/health', 1500);
  } catch {
    return { ok: false, offline: true };
  }
}

async function syncRotatorKeys(keys) {
  try {
    return await postRust('/v1/rotator/sync', { keys }, 3000);
  } catch {
    return null;
  }
}

async function reserveKey(estTokens, excludeIds = []) {
  return postRust('/v1/rotator/reserve', {
    est_tokens: Math.max(0, Math.round(estTokens || 0)),
    exclude_ids: excludeIds,
  });
}

async function reconcileKey({
  keyId,
  reservationId = null,
  actualTokens = 0,
  chargeRpd = true,
  newStatus = null,
  cooldownMs = 0,
}) {
  return postRust('/v1/rotator/reconcile', {
    key_id: keyId,
    reservation_id: reservationId,
    actual_tokens: Math.max(0, Math.round(actualTokens || 0)),
    charge_rpd: Boolean(chargeRpd),
    new_status: newStatus,
    cooldown_ms: Math.max(0, Math.round(cooldownMs || 0)),
  });
}

async function getRotatorStatus() {
  try {
    return await getRust('/v1/rotator/status', 2000);
  } catch {
    return null;
  }
}

async function computeTreeLayout(nodes) {
  try {
    return await postRust('/v1/tree/layout', nodes, 3000);
  } catch {
    // Lightweight JS fallback if Rust sidecar is restarting
    return fallbackTreeLayout(nodes);
  }
}

async function hybridSearch(query, docs, limit = 12) {
  try {
    const res = await postRust('/v1/search/hybrid', { query, docs, limit }, 3000);
    return Array.isArray(res?.hits) ? res.hits : [];
  } catch {
    return fallbackSearch(query, docs, limit);
  }
}

async function stitchWaBatches(batches) {
  try {
    return await postRust('/v1/wa/stitch', batches, 4000);
  } catch {
    const flat = batches.flatMap((b, idx) =>
      (b || []).map((m) => ({ ...m, screenshot_index: idx })),
    );
    return { messages: flat, duplicates_removed: 0, low_confidence_count: 0 };
  }
}

async function packContext(summaryText, lastSummaryEnd, messages) {
  try {
    return await postRust(
      '/v1/context/pack',
      { summary_text: summaryText || null, last_summary_end: lastSummaryEnd || 0, messages },
      2500,
    );
  } catch {
    const latestSeq = messages.length ? messages[messages.length - 1].seq_num : 0;
    const needsSummary =
      (lastSummaryEnd === 0 && latestSeq >= 25) ||
      (lastSummaryEnd > 0 && latestSeq - lastSummaryEnd >= 24);
    const slots = [];
    if (summaryText && summaryText.trim()) {
      slots.push({ seq_num: 0, role: 'system_summary', content: summaryText.trim() });
    }
    const rem = Math.max(0, 25 - slots.length);
    for (const m of messages.slice(-rem)) slots.push(m);
    const est = slots.reduce((s, x) => s + Math.ceil((x.content || '').length / 3.6) + 4, 0);
    return {
      slots,
      total_slots: slots.length,
      needs_summary: needsSummary,
      summary_range_start: needsSummary ? (lastSummaryEnd === 0 ? 1 : lastSummaryEnd + 1) : null,
      summary_range_end: needsSummary ? latestSeq : null,
      estimated_tokens: est,
    };
  }
}

function fallbackTreeLayout(inputs) {
  const byDepth = {};
  const map = Object.fromEntries(inputs.map((n) => [n.id, n]));
  const depthOf = (n, seen = new Set()) => {
    if (!n.parent_id || !map[n.parent_id] || seen.has(n.id)) return 0;
    seen.add(n.id);
    return 1 + depthOf(map[n.parent_id], seen);
  };
  const nodes = [];
  for (const n of inputs) {
    const d = depthOf(n);
    const idx = byDepth[d] || 0;
    byDepth[d] = idx + 1;
    nodes.push({
      ...n,
      depth: d,
      x: 24 + d * 240,
      y: 24 + idx * 78,
      width: d === 0 ? 152 : 200,
      height: 52,
    });
  }
  const pos = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const edges = nodes
    .filter((n) => n.parent_id && pos[n.parent_id])
    .map((n) => {
      const p = pos[n.parent_id];
      const x1 = p.x + p.width;
      const y1 = p.y + p.height / 2;
      const x2 = n.x;
      const y2 = n.y + n.height / 2;
      const dx = (x2 - x1) / 2;
      return { from_id: p.id, to_id: n.id, x1, y1, cx1: x1 + dx, cy1: y1, cx2: x2 - dx, cy2: y2, x2, y2, color_hex: n.color_hex };
    });
  return {
    nodes,
    edges,
    total_width: Math.max(400, ...nodes.map((n) => n.x + n.width + 24)),
    total_height: Math.max(260, ...nodes.map((n) => n.y + n.height + 24)),
  };
}

function fallbackSearch(query, docs, limit) {
  const q = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  return docs
    .map((d) => {
      const hay = `${d.title} ${d.category} ${d.mood_type} ${d.body}`.toLowerCase();
      let score = 0;
      const matched = [];
      for (const t of q) {
        if (hay.includes(t)) {
          score += d.title.toLowerCase().includes(t) ? 2.5 : 1.0;
          matched.push(t);
        }
      }
      return { id: d.id, doc_type: d.doc_type, title: d.title, score, matched_terms: matched };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

module.exports = {
  health,
  syncRotatorKeys,
  reserveKey,
  reconcileKey,
  getRotatorStatus,
  computeTreeLayout,
  hybridSearch,
  stitchWaBatches,
  packContext,
};
