const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../db/database');
const rustBridge = require('./rustBridge');

const MODEL_DEFAULT = String(process.env.GEMINI_MODEL || 'gemini-helium').trim() || 'gemini-helium';
const LEGACY_MODEL_ALIAS = 'gemini-helium';
const DEFAULT_RPM = 4;
const DEFAULT_TPM = 245000;
const DEFAULT_RPD = 19;

const VAULT_KEY_PATH = path.join(__dirname, '../../data/.vault_key');

function getVaultMasterKey() {
  const fromEnv = (process.env.VAULT_MASTER_KEY || '').trim();
  if (fromEnv && fromEnv.length >= 32) {
    if (/^[0-9a-f]{64}$/i.test(fromEnv)) {
      return Buffer.from(fromEnv, 'hex');
    }
    return crypto.createHash('sha256').update(fromEnv).digest();
  }
  const dir = path.dirname(VAULT_KEY_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(VAULT_KEY_PATH)) {
    const raw = fs.readFileSync(VAULT_KEY_PATH, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(VAULT_KEY_PATH, generated.toString('hex'), { mode: 0o600 });
  return generated;
}

function encryptSecret(plaintext) {
  const key = getVaultMasterKey();
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedHex: encrypted.toString('hex'),
    nonceHex: nonce.toString('hex'),
    authTagHex: authTag.toString('hex'),
  };
}

function decryptSecret(encryptedHex, nonceHex, authTagHex) {
  const key = getVaultMasterKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(nonceHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

function maskKey(raw) {
  const s = String(raw || '').trim();
  if (s.length <= 8) return '••••' + s.slice(-2);
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

// Compute America/Los_Angeles (US Pacific Time) date string with exact DST rules
function pacificOffsetHours(unixSecs) {
  const d = new Date(unixSecs * 1000);
  const year = d.getUTCFullYear();
  const nthSunday = (m, n) => {
    const firstDow = new Date(Date.UTC(year, m, 1)).getUTCDay();
    const firstSun = firstDow === 0 ? 1 : 8 - firstDow;
    return firstSun + (n - 1) * 7;
  };
  const dstStart = Date.UTC(year, 2, nthSunday(2, 2), 10, 0, 0) / 1000;
  const dstEnd = Date.UTC(year, 10, nthSunday(10, 1), 9, 0, 0) / 1000;
  return unixSecs >= dstStart && unixSecs < dstEnd ? -7 : -8;
}

function getPtDateString(nowMs = Date.now()) {
  const secs = Math.floor(nowMs / 1000);
  const offset = pacificOffsetHours(secs);
  const pt = new Date((secs + offset * 3600) * 1000);
  return pt.toISOString().slice(0, 10);
}

function getNextPtMidnightIso(nowMs = Date.now()) {
  const secs = Math.floor(nowMs / 1000);
  const offset = pacificOffsetHours(secs);
  const ptMs = (secs + offset * 3600) * 1000;
  const pt = new Date(ptMs);
  const nextLocalMidnightUtc =
    Date.UTC(pt.getUTCFullYear(), pt.getUTCMonth(), pt.getUTCDate() + 1, 0, 0, 0) / 1000;
  const approx = nextLocalMidnightUtc - offset * 3600;
  const refinedOffset = pacificOffsetHours(approx);
  return new Date((nextLocalMidnightUtc - refinedOffset * 3600) * 1000).toISOString();
}

function estimateTokens(payload) {
  if (typeof payload === 'string') return Math.max(128, Math.ceil(payload.length / 3.8) + 256);
  let textChars = 0;
  let mediaTokens = 0;
  const walk = (node) => {
    if (!node) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === 'object') {
      const inline = node.inline_data || node.inlineData;
      if (inline && typeof inline.data === 'string') {
        const mime = String(inline.mime_type || inline.mimeType || '').toLowerCase();
        if (mime.startsWith('image/')) mediaTokens += 350;
        else if (mime.startsWith('audio/')) mediaTokens += 2000;
        else if (mime.startsWith('video/')) mediaTokens += 5000;
        else mediaTokens += 1000;
        return;
      }
      for (const val of Object.values(node)) walk(val);
      return;
    }
    textChars += String(node).length + 2;
  };
  walk(payload);
  return Math.max(128, Math.ceil(textChars / 3.8) + mediaTokens + 256);
}

function loadKeysForRust() {
  const ptDate = getPtDateString();
  const keyRows = db.prepare('SELECT * FROM ai_api_keys ORDER BY created_at ASC').all();
  return keyRows.map((k) => {
    const usage = db
      .prepare('SELECT * FROM ai_key_usage_windows WHERE key_id = ? AND pt_date = ?')
      .get(k.id, ptDate);
    let rpmTimestamps = [];
    let tpmEvents = [];
    try { rpmTimestamps = JSON.parse(usage?.rpm_timestamps_json || '[]'); } catch {}
    try { tpmEvents = JSON.parse(usage?.tpm_events_json || '[]'); } catch {}
    return {
      id: k.id,
      label: k.label,
      enabled: Boolean(k.enabled),
      status: k.status || 'ACTIVE',
      rpm_limit: Number(k.rpm_limit || DEFAULT_RPM),
      tpm_limit: Number(k.tpm_limit || DEFAULT_TPM),
      rpd_limit: Number(k.rpd_limit || DEFAULT_RPD),
      cooldown_until_ms: Number(k.cooldown_until || 0),
      rpd_used: Number(usage?.rpd_used || 0),
      pt_date: ptDate,
      rpm_timestamps: Array.isArray(rpmTimestamps) ? rpmTimestamps : [],
      tpm_events: Array.isArray(tpmEvents) ? tpmEvents : [],
      last_used_ms: k.last_used_at ? Date.parse(k.last_used_at) || 0 : 0,
    };
  });
}

async function syncPoolToRust() {
  const seeds = loadKeysForRust();
  await rustBridge.syncRotatorKeys(seeds);
  return seeds;
}

function persistUsage(keyId, { chargeRpd, actualTokens, newStatus, cooldownUntilMs, lastError }) {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const ptDate = getPtDateString(nowMs);
  const winStart = nowMs - 60_000;

  const existing = db
    .prepare('SELECT * FROM ai_key_usage_windows WHERE key_id = ? AND pt_date = ?')
    .get(keyId, ptDate);
  let rpm = [];
  let tpm = [];
  if (existing) {
    try { rpm = JSON.parse(existing.rpm_timestamps_json || '[]'); } catch {}
    try { tpm = JSON.parse(existing.tpm_events_json || '[]'); } catch {}
  }
  rpm = rpm.filter((t) => t >= winStart);
  tpm = tpm.filter((e) => e && e.ts_ms >= winStart);

  let rpdUsed = Number(existing?.rpd_used || 0);
  let totalToday = Number(existing?.total_tokens_today || 0);
  if (chargeRpd) {
    rpdUsed += 1;
    totalToday += Math.max(0, Math.round(actualTokens || 0));
    rpm.push(nowMs);
    tpm.push({ ts_ms: nowMs, tokens: Math.max(0, Math.round(actualTokens || 0)) });
  }

  db.prepare(`
    INSERT INTO ai_key_usage_windows (id, key_id, pt_date, rpd_used, total_tokens_today, rpm_timestamps_json, tpm_events_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(key_id, pt_date) DO UPDATE SET
      rpd_used = excluded.rpd_used,
      total_tokens_today = excluded.total_tokens_today,
      rpm_timestamps_json = excluded.rpm_timestamps_json,
      tpm_events_json = excluded.tpm_events_json,
      updated_at = excluded.updated_at
  `).run(
    existing?.id || crypto.randomUUID(),
    keyId,
    ptDate,
    rpdUsed,
    totalToday,
    JSON.stringify(rpm),
    JSON.stringify(tpm),
    nowIso,
  );

  const keyRow = db.prepare('SELECT rpd_limit, status FROM ai_api_keys WHERE id = ?').get(keyId);
  let finalStatus = newStatus || (rpdUsed >= Number(keyRow?.rpd_limit || DEFAULT_RPD) ? 'EXHAUSTED_RPD' : 'ACTIVE');
  if (finalStatus === 'ACTIVE' && rpdUsed >= Number(keyRow?.rpd_limit || DEFAULT_RPD)) {
    finalStatus = 'EXHAUSTED_RPD';
  }
  db.prepare(`
    UPDATE ai_api_keys
    SET status = ?, cooldown_until = ?, last_error = ?, last_used_at = ?
    WHERE id = ?
  `).run(finalStatus, cooldownUntilMs || 0, String(lastError || '').slice(0, 260), nowIso, keyId);
}

function fallbackReserveLocal(estTokens, excludeIds = []) {
  const nowMs = Date.now();
  const ptDate = getPtDateString(nowMs);
  const winStart = nowMs - 60_000;
  const rows = db.prepare('SELECT * FROM ai_api_keys WHERE enabled = 1 ORDER BY last_used_at ASC').all();
  let best = null;
  for (const k of rows) {
    if (excludeIds.includes(k.id) || k.status === 'DISABLED' || k.status === 'INVALID_AUTH') continue;
    if (Number(k.cooldown_until || 0) > nowMs) continue;
    const usage = db
      .prepare('SELECT * FROM ai_key_usage_windows WHERE key_id = ? AND pt_date = ?')
      .get(k.id, ptDate);
    const rpdUsed = Number(usage?.rpd_used || 0);
    if (rpdUsed >= Number(k.rpd_limit || DEFAULT_RPD)) continue;
    let rpm = [];
    let tpm = [];
    try { rpm = JSON.parse(usage?.rpm_timestamps_json || '[]').filter((t) => t >= winStart); } catch {}
    try { tpm = JSON.parse(usage?.tpm_events_json || '[]').filter((e) => e.ts_ms >= winStart); } catch {}
    if (rpm.length >= Number(k.rpm_limit || DEFAULT_RPM)) continue;
    const tpmUsed = tpm.reduce((s, e) => s + Number(e.tokens || 0), 0);
    if (tpmUsed + estTokens > Number(k.tpm_limit || DEFAULT_TPM)) continue;
    const score =
      0.55 * (1 - rpdUsed / k.rpd_limit) +
      0.30 * (1 - rpm.length / k.rpm_limit) +
      0.15 * (1 - tpmUsed / k.tpm_limit);
    if (!best || score > best.score) best = { key_id: k.id, score, reservation_id: null };
  }
  if (!best) return { granted: false, reason: 'no_eligible_key', wait_ms: 0 };
  return { granted: true, key_id: best.key_id, reservation_id: null, pt_date: ptDate };
}

function addApiKey({ label, apiKey, modelName = MODEL_DEFAULT, rpmLimit = DEFAULT_RPM, tpmLimit = DEFAULT_TPM, rpdLimit = DEFAULT_RPD }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey || cleanKey.length < 16) {
    throw new Error('API Key tidak valid (terlalu pendek).');
  }
  const id = crypto.randomUUID();
  const enc = encryptSecret(cleanKey);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ai_api_keys (
      id, label, masked_key, encrypted_secret, nonce_hex, auth_tag_hex,
      model_name, rpm_limit, tpm_limit, rpd_limit, status, cooldown_until, last_error, enabled, last_used_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0, '', 1, '', ?)
  `).run(
    id,
    String(label || `Key ${maskKey(cleanKey)}`).trim().slice(0, 60),
    maskKey(cleanKey),
    enc.encryptedHex,
    enc.nonceHex,
    enc.authTagHex,
    String(modelName || MODEL_DEFAULT).trim(),
    Math.max(1, Math.min(4, Number(rpmLimit || DEFAULT_RPM))),
    Math.max(1000, Math.min(245000, Number(tpmLimit || DEFAULT_TPM))),
    Math.max(1, Math.min(19, Number(rpdLimit || DEFAULT_RPD))),
    now,
  );
  return id;
}

function getPoolOverview() {
  const nowMs = Date.now();
  const ptDate = getPtDateString(nowMs);
  const winStart = nowMs - 60_000;
  const rows = db.prepare('SELECT * FROM ai_api_keys ORDER BY created_at DESC').all();
  let totalRpdLimit = 0;
  let totalRpdUsed = 0;
  let activeCount = 0;

  const keys = rows.map((k) => {
    const usage = db
      .prepare('SELECT * FROM ai_key_usage_windows WHERE key_id = ? AND pt_date = ?')
      .get(k.id, ptDate);
    let rpm = [];
    let tpm = [];
    try { rpm = JSON.parse(usage?.rpm_timestamps_json || '[]').filter((t) => t >= winStart); } catch {}
    try { tpm = JSON.parse(usage?.tpm_events_json || '[]').filter((e) => e.ts_ms >= winStart); } catch {}
    const rpdUsed = Number(usage?.rpd_used || 0);
    const tpmUsed = tpm.reduce((s, e) => s + Number(e.tokens || 0), 0);
    let status = k.status || 'ACTIVE';
    if (!k.enabled) status = 'DISABLED';
    else if (status === 'EXHAUSTED_RPD' && rpdUsed < k.rpd_limit) status = 'ACTIVE';
    else if (rpdUsed >= k.rpd_limit) status = 'EXHAUSTED_RPD';
    else if ((status === 'COOLDOWN' || status === 'COOLDOWN_RATE') && Number(k.cooldown_until || 0) <= nowMs) status = 'ACTIVE';

    if (k.enabled && status === 'ACTIVE') activeCount += 1;
    if (k.enabled && status !== 'INVALID_AUTH') {
      totalRpdLimit += Number(k.rpd_limit || DEFAULT_RPD);
      totalRpdUsed += Math.min(rpdUsed, Number(k.rpd_limit || DEFAULT_RPD));
    }

    return {
      id: k.id,
      label: k.label,
      maskedKey: k.masked_key,
      modelName: k.model_name || MODEL_DEFAULT,
      enabled: Boolean(k.enabled),
      status,
      rpmUsed: rpm.length,
      rpmLimit: Number(k.rpm_limit || DEFAULT_RPM),
      tpmUsed,
      tpmLimit: Number(k.tpm_limit || DEFAULT_TPM),
      rpdUsed,
      rpdLimit: Number(k.rpd_limit || DEFAULT_RPD),
      totalTokensToday: Number(usage?.total_tokens_today || 0),
      cooldownUntil: Number(k.cooldown_until || 0),
      lastError: k.last_error || '',
      lastUsedAt: k.last_used_at || '',
      createdAt: k.created_at,
    };
  });

  const ledger = db
    .prepare(`
      SELECT l.*, k.label AS key_label, k.masked_key
      FROM ai_request_ledger l
      LEFT JOIN ai_api_keys k ON k.id = l.key_id
      ORDER BY l.created_at DESC
      LIMIT 25
    `)
    .all();

  return {
    model: MODEL_DEFAULT,
    limitsPerKey: { rpm: DEFAULT_RPM, tpm: DEFAULT_TPM, rpd: DEFAULT_RPD },
    ptDate,
    nextResetIso: getNextPtMidnightIso(nowMs),
    totalKeys: keys.length,
    activeKeys: activeCount,
    totalRpdUsed,
    totalRpdLimit,
    totalRpdRemaining: Math.max(0, totalRpdLimit - totalRpdUsed),
    keys,
    ledger,
  };
}

function getConfiguredFallbackModel() {
  const fromEnv = String(process.env.GEMINI_FALLBACK_MODEL || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const row = db.prepare("SELECT value FROM app_preferences WHERE key = 'ai_fallback_model'").get();
    return String(row?.value || '').trim();
  } catch {
    return '';
  }
}

/**
 * Calls Google AI Studio Gemini Helium REST endpoint with strict rotated-key quota enforcement.
 * Supports optional fallback model after consecutive 503/timeout responses and short jitter backoff.
 */
async function callGemini({ taskType, body, preferredKeyId = null, maxRetries = 4, timeoutMs = 45000 }) {
  await syncPoolToRust();
  const est = estimateTokens(body);
  const excluded = [];
  const fallbackModel = getConfiguredFallbackModel();
  let consecutiveOverloaded = 0;
  let lastErr = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    let keyRow = null;
    let reservationId = null;

    if (preferredKeyId && attempt === 0) {
      keyRow = db.prepare('SELECT * FROM ai_api_keys WHERE id = ?').get(preferredKeyId);
      if (!keyRow) throw new Error('API Key tidak ditemukan.');
    } else {
      let resv;
      try {
        resv = await rustBridge.reserveKey(est, excluded);
      } catch {
        resv = fallbackReserveLocal(est, excluded);
      }
      if (!resv?.granted || !resv.key_id) {
        if (resv?.reason === 'rate_limited_wait' && resv.wait_ms > 0 && resv.wait_ms <= 8000 && attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, resv.wait_ms));
          continue;
        }
        const resetIso = getNextPtMidnightIso();
        const err = new Error(
          resv?.reason === 'all_rpd_exhausted'
            ? `Semua API Key Gemini Helium mencapai batas harian (19 RPD). Reset pada ${resetIso}.`
            : resv?.reason === 'no_active_keys'
              ? 'Belum ada API Key Gemini Helium aktif di /dash.'
              : 'Seluruh API Key sedang cooldown RPM/TPM. Coba beberapa detik lagi.',
        );
        err.code = resv?.reason || 'POOL_UNAVAILABLE';
        err.nextResetIso = resetIso;
        throw err;
      }
      keyRow = db.prepare('SELECT * FROM ai_api_keys WHERE id = ?').get(resv.key_id);
      reservationId = resv.reservation_id || null;
    }

    let apiKey;
    try {
      apiKey = decryptSecret(keyRow.encrypted_secret, keyRow.nonce_hex, keyRow.auth_tag_hex);
    } catch (e) {
      persistUsage(keyRow.id, { chargeRpd: false, actualTokens: 0, newStatus: 'INVALID_AUTH', lastError: 'Decrypt gagal' });
      excluded.push(keyRow.id);
      lastErr = e;
      continue;
    }

    const configuredModel = String(keyRow.model_name || '').trim();
    const primaryModel = !configuredModel || configuredModel === LEGACY_MODEL_ALIAS ? MODEL_DEFAULT : configuredModel;
    const useFallback = Boolean(fallbackModel && fallbackModel !== primaryModel && consecutiveOverloaded >= 2);
    const model = useFallback ? fallbackModel : primaryModel;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const latency = Date.now() - started;
      const rawText = await response.text();
      let parsed = {};
      try { parsed = JSON.parse(rawText); } catch {}

      if (response.ok) {
        const usage = parsed.usageMetadata || {};
        const inTok = Number(usage.promptTokenCount || 0);
        const outTok = Number(usage.candidatesTokenCount || 0);
        const totalTok = Number(usage.totalTokenCount || inTok + outTok || est);

        persistUsage(keyRow.id, {
          chargeRpd: true,
          actualTokens: totalTok,
          newStatus: 'ACTIVE',
          cooldownUntilMs: 0,
          lastError: '',
        });
        await rustBridge
          .reconcileKey({
            keyId: keyRow.id,
            reservationId,
            actualTokens: totalTok,
            chargeRpd: true,
          })
          .catch(() => {});

        db.prepare(`
          INSERT INTO ai_request_ledger (id, key_id, task_type, est_tokens, actual_input_tokens, actual_output_tokens, total_tokens, latency_ms, http_status, error_code, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)
        `).run(crypto.randomUUID(), keyRow.id, taskType, est, inTok, outTok, totalTok, latency, response.status, new Date().toISOString());

        return { data: parsed, keyId: keyRow.id, model, usage: { inTok, outTok, totalTok }, latencyMs: latency };
      }

      const errMsg = parsed?.error?.message || rawText.slice(0, 220) || `HTTP ${response.status}`;
      let nextStatus = 'COOLDOWN_RATE';
      let cooldownMs = 60_000;
      let chargeRpd = false;

      if (response.status === 401 || response.status === 403) {
        nextStatus = 'INVALID_AUTH';
        cooldownMs = 0;
      } else if (response.status === 429) {
        const lower = errMsg.toLowerCase();
        if (lower.includes('per day') || lower.includes('daily') || lower.includes('rpd')) {
          nextStatus = 'EXHAUSTED_RPD';
          cooldownMs = 0;
        } else {
          nextStatus = 'COOLDOWN_RATE';
          const retryHdr = Number(response.headers.get('retry-after') || 0);
          cooldownMs = retryHdr > 0 ? retryHdr * 1000 : 60_000;
        }
      } else if (response.status >= 500) {
        nextStatus = 'COOLDOWN';
        cooldownMs = 20_000;
      } else {
        // Jangan potong RPD pada HTTP 400 (schema/param error)
        chargeRpd = response.status !== 400;
        nextStatus = 'ACTIVE';
        cooldownMs = 0;
      }

      persistUsage(keyRow.id, {
        chargeRpd,
        actualTokens: 0,
        newStatus: nextStatus,
        cooldownUntilMs: cooldownMs > 0 ? Date.now() + cooldownMs : 0,
        lastError: `${response.status}: ${errMsg}`,
      });
      await rustBridge
        .reconcileKey({
          keyId: keyRow.id,
          reservationId,
          actualTokens: 0,
          chargeRpd,
          newStatus: nextStatus,
          cooldownMs,
        })
        .catch(() => {});

      db.prepare(`
        INSERT INTO ai_request_ledger (id, key_id, task_type, est_tokens, actual_input_tokens, actual_output_tokens, total_tokens, latency_ms, http_status, error_code, created_at)
        VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?)
      `).run(crypto.randomUUID(), keyRow.id, taskType, est, latency, response.status, nextStatus, new Date().toISOString());

      lastErr = new Error(errMsg);
      lastErr.status = response.status;
      if (response.status === 400 || preferredKeyId) throw lastErr;
      if (response.status === 503 || response.status >= 500) {
        consecutiveOverloaded += 1;
        if (attempt < maxRetries - 1) {
          const jitter = 750 + Math.floor(Math.random() * 650);
          await new Promise((r) => setTimeout(r, jitter));
        }
      }
      excluded.push(keyRow.id);
    } catch (err) {
      const latency = Date.now() - started;
      const isTimeout = err.name === 'AbortError';
      if (isTimeout) {
        lastErr = new Error('Timeout menghubungi Gemini Helium.');
      } else {
        lastErr = err;
      }
      try {
        db.prepare(`
          INSERT INTO ai_request_ledger (id, key_id, task_type, est_tokens, actual_input_tokens, actual_output_tokens, total_tokens, latency_ms, http_status, error_code, created_at)
          VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          keyRow.id,
          taskType,
          est,
          latency,
          isTimeout ? 408 : 0,
          isTimeout ? 'TIMEOUT' : 'NET_ERR',
          new Date().toISOString(),
        );
      } catch {}
      await rustBridge
        .reconcileKey({ keyId: keyRow.id, reservationId, actualTokens: 0, chargeRpd: false })
        .catch(() => {});
      if (isTimeout) consecutiveOverloaded += 1;
      if (preferredKeyId || err.status === 400) throw lastErr;
      excluded.push(keyRow.id);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr || new Error('Gagal memanggil Gemini Helium dari seluruh API key pool.');
}

function extractTextFromGemini(resp) {
  const parts = resp?.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
}

function extractFunctionCallsFromGemini(resp) {
  const parts = resp?.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((p) => p.functionCall && p.functionCall.name)
    .map((p) => ({
      name: p.functionCall.name,
      args: p.functionCall.args || {},
      thoughtSignature: p.thoughtSignature || undefined,
    }));
}

function safeParseJsonObject(raw) {
  const clean = String(raw || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(clean.slice(start, end + 1)); } catch {}
    }
    return null;
  }
}

module.exports = {
  MODEL_DEFAULT,
  addApiKey,
  getPoolOverview,
  syncPoolToRust,
  callGemini,
  extractTextFromGemini,
  extractFunctionCallsFromGemini,
  safeParseJsonObject,
  getPtDateString,
  getNextPtMidnightIso,
};
