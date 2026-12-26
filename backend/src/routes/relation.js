const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const db = require('../db/database');
const { requireAppKey } = require('../middleware/appAuth');
const rustBridge = require('../services/rustBridge');
const gemini = require('../services/geminiRotator');

const router = express.Router();
const CHAT_MEDIA_DIR = path.join(__dirname, '../../data/relation_media');
const MAX_MEDIA_BYTES = 16 * 1024 * 1024;
const MAX_INLINE_TOTAL_BYTES = 12 * 1024 * 1024;

function ensureMediaDir() {
  if (!fs.existsSync(CHAT_MEDIA_DIR)) fs.mkdirSync(CHAT_MEDIA_DIR, { recursive: true });
}

function normalizeMediaMime(kind, rawMime, fileName) {
  const ext = String(fileName || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
  const mime = String(rawMime || '').toLowerCase().trim();
  if (kind === 'image') {
    if (mime === 'image/png' || ext === 'png') return { mimeType: 'image/png', ext: 'png' };
    if (mime === 'image/webp' || ext === 'webp') return { mimeType: 'image/webp', ext: 'webp' };
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  if (kind === 'video') {
    if (mime === 'video/webm' || ext === 'webm') return { mimeType: 'video/webm', ext: 'webm' };
    if (mime === 'video/quicktime' || ext === 'mov') return { mimeType: 'video/quicktime', ext: 'mov' };
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  if (kind === 'file') {
    const fileMap = {
      pdf: 'application/pdf',
      txt: 'text/plain',
      md: 'text/markdown',
      csv: 'text/csv',
      json: 'application/json',
      xml: 'application/xml',
      log: 'text/plain',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      zip: 'application/zip',
      rar: 'application/vnd.rar',
      '7z': 'application/x-7z-compressed',
    };
    if (fileMap[ext]) return { mimeType: fileMap[ext], ext };
    if (mime === 'application/pdf') return { mimeType: 'application/pdf', ext: 'pdf' };
    if (mime.startsWith('text/')) return { mimeType: mime, ext: ext || 'txt' };
    const safeExt = ext && ext.length <= 8 ? ext : 'bin';
    return { mimeType: mime || 'application/octet-stream', ext: safeExt };
  }
  // audio or vn
  if (mime === 'audio/mpeg' || mime === 'audio/mp3' || ext === 'mp3') return { mimeType: 'audio/mp3', ext: 'mp3' };
  if (mime === 'audio/wav' || mime === 'audio/x-wav' || ext === 'wav') return { mimeType: 'audio/wav', ext: 'wav' };
  if (mime === 'audio/ogg' || ext === 'ogg') return { mimeType: 'audio/ogg', ext: 'ogg' };
  if (mime === 'audio/aac' || ext === 'aac') return { mimeType: 'audio/aac', ext: 'aac' };
  return { mimeType: 'audio/mp4', ext: 'm4a' };
}

function formatDurationShort(ms) {
  const totalSec = Math.max(0, Math.round(Number(ms || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function summarizeMediaLabel(items) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const labels = items.map((m) => {
    if (m.kind === 'image') return 'Foto';
    if (m.kind === 'video') return `Video${m.durationMs ? ` (${formatDurationShort(m.durationMs)})` : ''}`;
    if (m.kind === 'vn') return `Voice Note${m.durationMs ? ` (${formatDurationShort(m.durationMs)})` : ''}`;
    if (m.kind === 'file') return `File: ${m.fileName || 'dokumen'}`;
    return `Audio${m.durationMs ? ` (${formatDurationShort(m.durationMs)})` : ''}`;
  });
  return `[Lampiran: ${labels.join(', ')}]`;
}

function saveChatMediaItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { savedMeta: [], geminiParts: [], skippedInlineNames: [] };
  }
  ensureMediaDir();
  const savedMeta = [];
  const geminiParts = [];
  const skippedInlineNames = [];
  let inlineBytesUsed = 0;

  for (const item of rawItems.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const rawB64 = String(item.base64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
    if (!rawB64) continue;
    const kind = ['image', 'video', 'audio', 'vn', 'file'].includes(item.kind) ? item.kind : 'file';
    const rawName = String(item.fileName || (kind === 'vn' ? 'Voice Note.m4a' : `${kind}`)).trim().slice(0, 120);
    const { mimeType, ext } = normalizeMediaMime(kind, item.mimeType, rawName);
    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0 || buf.length > MAX_MEDIA_BYTES) {
      throw new Error(`Ukuran media "${rawName}" melebihi batas 16 MB.`);
    }
    const id = `med_${crypto.randomUUID().slice(0, 12)}`;
    const savedFileName = `${id}.${ext}`;
    fs.writeFileSync(path.join(CHAT_MEDIA_DIR, savedFileName), buf);
    const durationMs = Math.max(0, Math.round(Number(item.durationMs || 0)));
    savedMeta.push({
      id,
      kind,
      fileName: rawName,
      mimeType,
      sizeBytes: buf.length,
      durationMs,
      localPath: typeof item.localPath === 'string' ? item.localPath : '',
      url: `/api/relation/media/${savedFileName}`,
    });

    if (kind === 'file') {
      const isText = mimeType.startsWith('text/') || ['application/json', 'application/xml'].includes(mimeType);
      const isPdf = mimeType === 'application/pdf';
      if (isText) {
        const snippet = buf.toString('utf8').slice(0, 24000);
        geminiParts.push({ text: `[ISI FILE "${rawName}"]\n${snippet}` });
      } else if (isPdf && inlineBytesUsed + buf.length <= MAX_INLINE_TOTAL_BYTES) {
        geminiParts.push({ inline_data: { mime_type: 'application/pdf', data: rawB64 } });
        inlineBytesUsed += buf.length;
      } else {
        skippedInlineNames.push(`${rawName} (${Math.round(buf.length / 1024)} KB)`);
      }
    } else if (inlineBytesUsed + buf.length <= MAX_INLINE_TOTAL_BYTES) {
      geminiParts.push({ inline_data: { mime_type: mimeType, data: rawB64 } });
      inlineBytesUsed += buf.length;
    } else {
      skippedInlineNames.push(rawName);
    }
  }

  return { savedMeta, geminiParts, skippedInlineNames };
}

const CATEGORY_COLORS = [
  '#2563EB', '#E11D48', '#16A34A', '#D97706', '#6366F1', '#0284C7', '#9333EA', '#0F766E',
];

function slugify(str) {
  return String(str || 'umum')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'umum';
}

function ensureProfile() {
  let row = db.prepare("SELECT * FROM rel_profiles WHERE id = 'default'").get();
  if (!row) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO rel_profiles (id, haikal_name, haikal_style, partner_name, partner_notes, love_languages, red_lines, comfort_actions, updated_at)
      VALUES ('default', 'Haikal', 'Hangat, jujur, kadang langsung ke inti tapi penyayang', 'Sayang', '', 'Quality Time, Gifts, Words of Affirmation', '', '', ?)
    `).run(now);
    row = db.prepare("SELECT * FROM rel_profiles WHERE id = 'default'").get();
  }
  return row;
}

function findOrCreateCategory(name, parentId = null) {
  const clean = String(name || 'Umum').trim().slice(0, 60) || 'Umum';
  const slug = slugify(clean);
  const existing = db
    .prepare('SELECT * FROM rel_categories WHERE slug = ? AND deleted = 0')
    .get(slug);
  if (existing) return existing;

  const count = db.prepare('SELECT COUNT(*) AS c FROM rel_categories WHERE deleted = 0').get()?.c || 0;
  const id = `cat_${crypto.randomUUID().slice(0, 8)}`;
  const color = CATEGORY_COLORS[count % CATEGORY_COLORS.length];
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO rel_categories (id, parent_id, name, slug, color_hex, sort_order, updated_at, deleted)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `).run(id, parentId, clean, slug, color, count, now);
  return db.prepare('SELECT * FROM rel_categories WHERE id = ?').get(id);
}

function buildSearchDocs() {
  const rules = db
    .prepare(`
      SELECT r.*, c.name AS category_name
      FROM rel_rules r
      LEFT JOIN rel_categories c ON c.id = r.category_id
      WHERE r.deleted = 0 AND r.status = 'active'
    `)
    .all();
  const docs = rules.map((r) => ({
    id: r.id,
    doc_type: 'rule',
    title: r.title,
    category: r.category_name || '',
    mood_type: r.mood_type || '',
    body: `${r.trigger_condition} ${r.required_action} ${r.forbidden_action} ${r.example_phrase}`,
  }));

  const incidents = db.prepare('SELECT * FROM rel_incidents ORDER BY created_at DESC LIMIT 80').all();
  for (const inc of incidents) {
    docs.push({
      id: inc.id,
      doc_type: 'incident',
      title: inc.trigger_text.slice(0, 80),
      category: 'Riwayat Kejadian',
      mood_type: inc.mood_type || '',
      body: `${inc.trigger_text} ${inc.action_taken} ${inc.outcome_worked === 1 ? 'berhasil' : inc.outcome_worked === 0 ? 'gagal' : ''}`,
    });
  }

  const summaries = db.prepare('SELECT * FROM rel_chat_summaries ORDER BY created_at DESC LIMIT 60').all();
  for (const s of summaries) {
    docs.push({
      id: s.session_id,
      doc_type: 'session_summary',
      title: `Ringkasan Sesi (${s.covers_from_seq}-${s.covers_to_seq})`,
      category: 'Riwayat Chat',
      mood_type: '',
      body: s.summary_text || '',
    });
  }
  return docs;
}

function getLiveTreeForAi() {
  const cats = db
    .prepare('SELECT id, name, slug, color_hex, bg_color_hex, stroke_color_hex, sort_order FROM rel_categories WHERE deleted = 0 ORDER BY sort_order ASC')
    .all();
  const rules = db
    .prepare("SELECT id, category_id, title, mood_type, polarity, trigger_condition, required_action, forbidden_action, example_phrase, severity FROM rel_rules WHERE deleted = 0 AND status = 'active'")
    .all();
  const evRows = db
    .prepare('SELECT rule_id, COUNT(*) AS c FROM rel_rule_evidence GROUP BY rule_id')
    .all();
  const evCountMap = new Map(evRows.map((e) => [e.rule_id, Number(e.c || 0)]));
  return cats.map((c) => {
    const catRules = rules
      .filter((r) => r.category_id === c.id)
      .map((r) => ({
        id: r.id,
        categoryId: r.category_id,
        title: r.title,
        moodType: r.mood_type,
        polarity: r.polarity,
        triggerCondition: r.trigger_condition,
        requiredAction: r.required_action,
        forbiddenAction: r.forbidden_action,
        examplePhrase: r.example_phrase,
        severity: r.severity,
        evidenceCount: evCountMap.get(r.id) || 0,
      }));
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      colorHex: c.color_hex,
      bgColorHex: c.bg_color_hex,
      strokeColorHex: c.stroke_color_hex,
      sortOrder: c.sort_order,
      ruleCount: catRules.length,
      rules: catRules,
    };
  });
}

function hasReorgActionItems(actions) {
  if (!actions || typeof actions !== 'object') return false;
  return (
    (Array.isArray(actions.renameCategories) && actions.renameCategories.length > 0) ||
    (Array.isArray(actions.mergeCategories) && actions.mergeCategories.length > 0) ||
    (Array.isArray(actions.moveRules) && actions.moveRules.length > 0) ||
    (Array.isArray(actions.mergeRules) && actions.mergeRules.length > 0)
  );
}

function resolveActiveCategory(id, name, redirectedCats = new Map(), allowCreate = false) {
  let lookupId = id ? String(id).trim() : '';
  while (lookupId && redirectedCats.has(lookupId)) {
    lookupId = redirectedCats.get(lookupId);
  }
  if (lookupId) {
    const byId = db.prepare('SELECT * FROM rel_categories WHERE id = ? AND deleted = 0').get(lookupId);
    if (byId) return byId;
  }
  const cleanName = String(name || '').trim();
  if (cleanName) {
    const targetSlug = slugify(cleanName);
    const activeCats = db.prepare('SELECT * FROM rel_categories WHERE deleted = 0').all();
    const match = activeCats.find(
      (c) => c.slug === targetSlug || String(c.name || '').trim().toLowerCase() === cleanName.toLowerCase(),
    );
    if (match) return match;
    if (allowCreate) return findOrCreateCategory(cleanName);
  }
  return null;
}

function snapshotTreeState() {
  return {
    categories: db.prepare('SELECT * FROM rel_categories').all(),
    rules: db.prepare('SELECT * FROM rel_rules').all(),
    evidence: db.prepare('SELECT * FROM rel_rule_evidence').all(),
  };
}

function restoreTableRows(tableName, rows) {
  const allowed = new Set(['rel_categories', 'rel_rules', 'rel_rule_evidence']);
  if (!allowed.has(tableName)) throw new Error(`Tabel tidak valid: ${tableName}`);
  db.exec(`DELETE FROM ${tableName}`);
  if (!Array.isArray(rows) || rows.length === 0) return;
  const cols = Object.keys(rows[0]).filter((k) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k));
  const placeholders = cols.map(() => '?').join(', ');
  const stmt = db.prepare(`INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${placeholders})`);
  for (const row of rows) {
    stmt.run(...cols.map((c) => (row[c] === undefined ? null : row[c])));
  }
}

function applyReorgActions(reorgActions, sessionId = '') {
  if (!hasReorgActionItems(reorgActions)) return null;
  const now = new Date().toISOString();
  const reorgId = `reorg_${crypto.randomUUID().slice(0, 10)}`;
  const beforeSnapshot = snapshotTreeState();
  const changes = [];
  const redirectedCats = new Map();
  const redirectedRules = new Map();

  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Rename categories
    if (Array.isArray(reorgActions.renameCategories)) {
      for (const item of reorgActions.renameCategories) {
        if (!item || typeof item !== 'object') continue;
        const newName = String(item.newName || '').trim().slice(0, 80);
        if (!newName) continue;
        const cat = resolveActiveCategory(item.categoryId, item.categoryName, redirectedCats, false);
        if (!cat || cat.name === newName) continue;
        const newSlug = slugify(newName);
        db.prepare('UPDATE rel_categories SET name = ?, slug = ?, updated_at = ? WHERE id = ?')
          .run(newName, newSlug, now, cat.id);
        changes.push(`Ganti nama kategori "${cat.name}" → "${newName}"`);
      }
    }

    // 2. Merge categories (source -> target, moves all active rules, soft-deletes source)
    if (Array.isArray(reorgActions.mergeCategories)) {
      for (const item of reorgActions.mergeCategories) {
        if (!item || typeof item !== 'object') continue;
        const src = resolveActiveCategory(item.sourceCategoryId, item.sourceCategoryName, redirectedCats, false);
        if (!src) continue;
        let dst = resolveActiveCategory(item.targetCategoryId, item.targetCategoryName, redirectedCats, true);
        if (!dst || dst.id === src.id) continue;
        const moveRes = db
          .prepare('UPDATE rel_rules SET category_id = ?, updated_at = ? WHERE category_id = ? AND deleted = 0')
          .run(dst.id, now, src.id);
        db.prepare('UPDATE rel_categories SET deleted = 1, updated_at = ? WHERE id = ?').run(now, src.id);
        redirectedCats.set(src.id, dst.id);
        const movedCount = Number(moveRes?.changes || 0);
        changes.push(`Gabung kategori "${src.name}" → "${dst.name}" (${movedCount} aturan dipindahkan)`);
      }
    }

    // 3. Move individual rules between categories
    if (Array.isArray(reorgActions.moveRules)) {
      for (const item of reorgActions.moveRules) {
        if (!item || typeof item !== 'object') continue;
        let rid = String(item.ruleId || '').trim();
        while (rid && redirectedRules.has(rid)) rid = redirectedRules.get(rid);
        if (!rid) continue;
        const rule = db.prepare('SELECT * FROM rel_rules WHERE id = ? AND deleted = 0').get(rid);
        if (!rule) continue;
        const dst = resolveActiveCategory(item.targetCategoryId, item.targetCategoryName, redirectedCats, true);
        if (!dst || rule.category_id === dst.id) continue;
        const oldCat = db.prepare('SELECT name FROM rel_categories WHERE id = ?').get(rule.category_id);
        db.prepare('UPDATE rel_rules SET category_id = ?, updated_at = ? WHERE id = ?').run(dst.id, now, rule.id);
        changes.push(`Pindah aturan "${rule.title}" dari "${oldCat?.name || 'Lainnya'}" → "${dst.name}"`);
      }
    }

    // 4. Merge duplicate rules while preserving all WA evidence rows
    if (Array.isArray(reorgActions.mergeRules)) {
      for (const item of reorgActions.mergeRules) {
        if (!item || typeof item !== 'object') continue;
        const keepId = String(item.keepRuleId || '').trim();
        if (!keepId) continue;
        const keepRule = db.prepare('SELECT * FROM rel_rules WHERE id = ? AND deleted = 0').get(keepId);
        if (!keepRule) continue;
        const removeIds = Array.isArray(item.removeRuleIds)
          ? [...new Set(item.removeRuleIds.map((x) => String(x || '').trim()).filter((x) => x && x !== keepId))]
          : [];
        const removedTitles = [];
        let movedEvidence = 0;
        for (const remId of removeIds) {
          const remRule = db.prepare('SELECT * FROM rel_rules WHERE id = ? AND deleted = 0').get(remId);
          if (!remRule) continue;
          const evRes = db.prepare('UPDATE rel_rule_evidence SET rule_id = ? WHERE rule_id = ?').run(keepId, remId);
          movedEvidence += Number(evRes?.changes || 0);
          db.prepare("UPDATE rel_rules SET status = 'superseded', deleted = 1, updated_at = ? WHERE id = ?").run(now, remId);
          redirectedRules.set(remId, keepId);
          removedTitles.push(remRule.title);
        }
        const nextTitle = typeof item.newTitle === 'string' && item.newTitle.trim() ? item.newTitle.trim() : keepRule.title;
        const nextTrigger = typeof item.newTriggerCondition === 'string' && item.newTriggerCondition.trim()
          ? item.newTriggerCondition.trim() : keepRule.trigger_condition;
        const nextReq = typeof item.newRequiredAction === 'string' && item.newRequiredAction.trim()
          ? item.newRequiredAction.trim() : keepRule.required_action;
        const nextForb = typeof item.newForbiddenAction === 'string' && item.newForbiddenAction.trim()
          ? item.newForbiddenAction.trim() : keepRule.forbidden_action;
        const nextEx = typeof item.newExamplePhrase === 'string' && item.newExamplePhrase.trim()
          ? item.newExamplePhrase.trim() : keepRule.example_phrase;
        const nextPol = ['MUST', 'AVOID', 'CONTEXT'].includes(item.newPolarity) ? item.newPolarity : keepRule.polarity;
        const textChanged =
          nextTitle !== keepRule.title ||
          nextTrigger !== keepRule.trigger_condition ||
          nextReq !== keepRule.required_action ||
          nextForb !== keepRule.forbidden_action ||
          nextEx !== keepRule.example_phrase ||
          nextPol !== keepRule.polarity;
        if (removedTitles.length === 0 && !textChanged) continue;
        if (textChanged) {
          db.prepare(`
            UPDATE rel_rules SET
              title = ?, trigger_condition = ?, required_action = ?, forbidden_action = ?,
              example_phrase = ?, polarity = ?, updated_at = ?
            WHERE id = ?
          `).run(nextTitle, nextTrigger, nextReq, nextForb, nextEx, nextPol, now, keepId);
        }
        const evNote = movedEvidence > 0 ? `, ${movedEvidence} bukti WA dipertahankan` : '';
        if (removedTitles.length > 0) {
          changes.push(`Gabung ${removedTitles.length + 1} aturan duplikat ke "${nextTitle}"${evNote}`);
        } else {
          changes.push(`Perjelas teks aturan "${nextTitle}"`);
        }
      }
    }

    if (changes.length === 0) {
      db.exec('ROLLBACK');
      return null;
    }

    const summary = String(reorgActions.summary || `Tree dirapikan (${changes.length} perubahan)`).trim();
    db.prepare(`
      INSERT INTO rel_reorg_history (id, session_id, summary, changes_json, before_json, reverted, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(reorgId, String(sessionId || ''), summary, JSON.stringify(changes), JSON.stringify(beforeSnapshot), now);
    db.exec('COMMIT');

    return {
      reorgId,
      summary,
      changes,
      appliedAt: now,
      reverted: false,
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

function revertReorgById(reorgId) {
  const row = db.prepare('SELECT * FROM rel_reorg_history WHERE id = ?').get(String(reorgId || '').trim());
  if (!row) return { error: 'NOT_FOUND' };
  if (Number(row.reverted) === 1) return { error: 'ALREADY_REVERTED' };
  const snap = gemini.safeParseJsonObject(row.before_json);
  if (!snap || !Array.isArray(snap.categories) || !Array.isArray(snap.rules)) {
    return { error: 'INVALID_SNAPSHOT' };
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    restoreTableRows('rel_categories', snap.categories);
    restoreTableRows('rel_rules', snap.rules);
    if (Array.isArray(snap.evidence)) {
      restoreTableRows('rel_rule_evidence', snap.evidence);
    }
    db.prepare('UPDATE rel_reorg_history SET reverted = 1 WHERE id = ?').run(row.id);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
  let changes = [];
  try { changes = JSON.parse(row.changes_json || '[]'); } catch {}
  return {
    reorgId: row.id,
    summary: row.summary,
    changes,
    appliedAt: row.created_at,
    reverted: true,
  };
}

// ─── Tool Declarations for Gemini Helium Parallel Function Calling ────────────
const RELATION_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'get_relationship_profile',
        description: 'Membaca profil Haikal, profil pacar, love language, red lines, dan hal yang menenangkan dia.',
        parameters: { type: 'OBJECT', properties: { section: { type: 'STRING' } } },
      },
      {
        name: 'search_rules',
        description: 'Mencari aturan hubungan yang relevan memakai hybrid BM25 + fuzzy Bahasa Indonesia (wajib dipanggil sebelum menjawab).',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING' },
            category: { type: 'STRING' },
            mood_type: { type: 'STRING' },
            limit: { type: 'INTEGER' },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_category_tree',
        description: 'Membaca daftar seluruh kategori dan aturan aktif di pohon Ruang Kita.',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'get_rule_evidence',
        description: 'Mengambil bukti kutipan pesan WhatsApp asli (tanggal, jam, pengirim) yang mendasari suatu aturan.',
        parameters: {
          type: 'OBJECT',
          properties: { rule_id: { type: 'STRING' } },
          required: ['rule_id'],
        },
      },
      {
        name: 'get_recent_incidents',
        description: 'Melihat riwayat kejadian ngambek/marah terakhir dan apakah tindakan sebelumnya berhasil.',
        parameters: {
          type: 'OBJECT',
          properties: { days: { type: 'INTEGER' } },
        },
      },
      {
        name: 'search_past_conversations',
        description: 'Mencari sesi percakapan AI sebelumnya yang relevan untuk membandingkan solusi & pola.',
        parameters: {
          type: 'OBJECT',
          properties: { query: { type: 'STRING' }, exclude_session_id: { type: 'STRING' } },
          required: ['query'],
        },
      },
      {
        name: 'read_conversation_messages',
        description: 'Membaca transkrip mentah pesan lama di sesi tertentu (termasuk pesan 1-25 yang sudah diringkas).',
        parameters: {
          type: 'OBJECT',
          properties: {
            session_id: { type: 'STRING' },
            from_seq: { type: 'INTEGER' },
            to_seq: { type: 'INTEGER' },
          },
          required: ['session_id'],
        },
      },
      {
        name: 'ai_internal_search',
        description: 'Pencarian menyeluruh di dalam aturan, bukti WA, insiden, dan ringkasan chat lama sekaligus.',
        parameters: {
          type: 'OBJECT',
          properties: { query: { type: 'STRING' } },
          required: ['query'],
        },
      },
    ],
  },
];

async function executeLocalTool(name, args, currentSessionId) {
  const started = Date.now();
  let result;
  switch (name) {
    case 'get_relationship_profile': {
      const p = ensureProfile();
      result = {
        haikalName: p.haikal_name,
        haikalStyle: p.haikal_style,
        partnerName: p.partner_name,
        partnerNotes: p.partner_notes,
        loveLanguages: p.love_languages,
        redLines: p.red_lines,
        comfortActions: p.comfort_actions,
      };
      break;
    }
    case 'search_rules': {
      const allRules = db
        .prepare(`
          SELECT r.*, c.name AS category_name
          FROM rel_rules r
          LEFT JOIN rel_categories c ON c.id = r.category_id
          WHERE r.deleted = 0 AND r.status = 'active'
        `)
        .all();
      const docs = allRules.map((r) => ({
        id: r.id,
        doc_type: 'rule',
        title: r.title,
        category: r.category_name || '',
        mood_type: r.mood_type || '',
        body: `${r.trigger_condition} ${r.required_action} ${r.forbidden_action} ${r.example_phrase}`,
      }));
      const hits = await rustBridge.hybridSearch(args.query || '', docs, Math.min(12, Number(args.limit || 8)));
      const hitMap = new Map(hits.map((h) => [h.id, h.score]));
      const byId = new Map(allRules.map((r) => [r.id, r]));
      result = hits
        .map((h) => {
          const r = byId.get(h.id);
          if (!r) return null;
          if (args.category && !String(r.category_name || '').toLowerCase().includes(String(args.category).toLowerCase())) return null;
          if (args.mood_type && args.mood_type !== 'umum' && r.mood_type !== args.mood_type && r.mood_type !== 'umum') return null;
          const ev = db.prepare('SELECT sender, quote_text, event_date, event_time FROM rel_rule_evidence WHERE rule_id = ? LIMIT 3').all(r.id);
          return {
            ruleId: r.id,
            category: r.category_name,
            title: r.title,
            polarity: r.polarity,
            moodType: r.mood_type,
            trigger: r.trigger_condition,
            requiredAction: r.required_action,
            forbiddenAction: r.forbidden_action,
            examplePhrase: r.example_phrase,
            severity: r.severity,
            score: hitMap.get(r.id) || 0,
            evidence: ev,
          };
        })
        .filter(Boolean);
      break;
    }
    case 'get_category_tree': {
      result = getLiveTreeForAi();
      break;
    }
    case 'get_rule_evidence': {
      result = db
        .prepare('SELECT * FROM rel_rule_evidence WHERE rule_id = ? ORDER BY created_at DESC LIMIT 8')
        .all(String(args.rule_id || ''));
      break;
    }
    case 'get_recent_incidents': {
      const days = Math.max(1, Math.min(90, Number(args.days || 30)));
      const since = new Date(Date.now() - days * 86400 * 1000).toISOString();
      result = db
        .prepare('SELECT * FROM rel_incidents WHERE created_at >= ? ORDER BY created_at DESC LIMIT 12')
        .all(since);
      break;
    }
    case 'search_past_conversations': {
      const docs = db
        .prepare('SELECT * FROM rel_chat_messages WHERE session_id != ? ORDER BY created_at DESC LIMIT 200')
        .all(String(args.exclude_session_id || currentSessionId || ''))
        .map((m) => ({
          id: `${m.session_id}:${m.seq_num}`,
          doc_type: m.role,
          title: `Sesi ${m.session_id.slice(0, 8)} #${m.seq_num}`,
          category: 'chat',
          mood_type: '',
          body: m.content,
        }));
      const hits = await rustBridge.hybridSearch(args.query || '', docs, 6);
      result = hits.map((h) => {
        const [sid, seq] = h.id.split(':');
        const msg = db.prepare('SELECT content, role, created_at FROM rel_chat_messages WHERE session_id = ? AND seq_num = ?').get(sid, Number(seq));
        return { sessionId: sid, seqNum: Number(seq), role: msg?.role, snippet: String(msg?.content || '').slice(0, 220), score: h.score };
      });
      break;
    }
    case 'read_conversation_messages': {
      const sid = String(args.session_id || currentSessionId || '');
      const fromSeq = Math.max(1, Number(args.from_seq || 1));
      const toSeq = Math.min(fromSeq + 24, Number(args.to_seq || fromSeq + 24));
      result = db
        .prepare('SELECT seq_num, role, content, created_at FROM rel_chat_messages WHERE session_id = ? AND seq_num BETWEEN ? AND ? ORDER BY seq_num ASC')
        .all(sid, fromSeq, toSeq);
      break;
    }
    case 'ai_internal_search': {
      const docs = buildSearchDocs();
      result = await rustBridge.hybridSearch(args.query || '', docs, 10);
      break;
    }
    default:
      result = { note: `Tool ${name} tidak dikenal.` };
  }
  return {
    name,
    args,
    result,
    latencyMs: Date.now() - started,
    summary: Array.isArray(result) ? `${result.length} hasil` : 'ok',
  };
}

// ─── GET /api/relation/pool-status ────────────────────────────────────────────
router.get('/pool-status', requireAppKey, (_req, res) => {
  const ov = gemini.getPoolOverview();
  return res.json({
    success: true,
    data: {
      model: ov.model,
      activeKeys: ov.activeKeys,
      totalKeys: ov.totalKeys,
      totalRpdUsed: ov.totalRpdUsed,
      totalRpdLimit: ov.totalRpdLimit,
      totalRpdRemaining: ov.totalRpdRemaining,
      nextResetIso: ov.nextResetIso,
    },
  });
});

// ─── Profile ──────────────────────────────────────────────────────────────────
router.get('/profile', requireAppKey, (_req, res) => {
  return res.json({ success: true, data: ensureProfile() });
});

router.post('/profile', requireAppKey, (req, res) => {
  const p = ensureProfile();
  const b = req.body || {};
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE rel_profiles SET
      haikal_name = ?, haikal_style = ?, partner_name = ?, partner_notes = ?,
      love_languages = ?, red_lines = ?, comfort_actions = ?, updated_at = ?
    WHERE id = 'default'
  `).run(
    String(b.haikalName ?? b.haikal_name ?? p.haikal_name).trim(),
    String(b.haikalStyle ?? b.haikal_style ?? p.haikal_style).trim(),
    String(b.partnerName ?? b.partner_name ?? p.partner_name).trim(),
    String(b.partnerNotes ?? b.partner_notes ?? p.partner_notes).trim(),
    String(b.loveLanguages ?? b.love_languages ?? p.love_languages).trim(),
    String(b.redLines ?? b.red_lines ?? p.red_lines).trim(),
    String(b.comfortActions ?? b.comfort_actions ?? p.comfort_actions).trim(),
    now,
  );
  return res.json({ success: true, data: ensureProfile() });
});

// ─── GET /api/relation/tree (with Rust LR Layout) ─────────────────────────────
router.get('/tree', requireAppKey, async (_req, res) => {
  try {
    const profile = ensureProfile();
    const categories = db.prepare('SELECT * FROM rel_categories WHERE deleted = 0 ORDER BY sort_order ASC, name ASC').all();
    const rules = db.prepare('SELECT * FROM rel_rules WHERE deleted = 0 AND status = \'active\' ORDER BY severity DESC, updated_at DESC').all();
    const evidence = db.prepare('SELECT * FROM rel_rule_evidence ORDER BY created_at DESC').all();

    const evByRule = {};
    for (const e of evidence) {
      if (!evByRule[e.rule_id]) evByRule[e.rule_id] = [];
      evByRule[e.rule_id].push({
        id: e.id,
        sender: e.sender,
        quoteText: e.quote_text,
        eventDate: e.event_date,
        eventTime: e.event_time,
        note: e.note,
      });
    }

    const layoutInputs = [
      {
        id: 'root',
        parent_id: null,
        kind: 'root',
        label: `Profil ${profile.partner_name || 'Dia'}`,
        color_hex: '#2563EB',
      },
    ];
    const countWrappedLines = (txt, charsPerLine) => {
      const parts = String(txt || '').split(/\r?\n/);
      let lines = 0;
      for (const p of parts) {
        lines += Math.max(1, Math.ceil(p.length / charsPerLine));
      }
      return Math.max(1, lines);
    };

    for (const c of categories) {
      const catLabel = String(c.name || '');
      const catHeight = Math.max(54, 24 + countWrappedLines(catLabel, 18) * 18);
      layoutInputs.push({
        id: c.id,
        parent_id: c.parent_id && categories.some((x) => x.id === c.parent_id) ? c.parent_id : 'root',
        kind: 'category',
        label: catLabel,
        color_hex: c.stroke_color_hex || c.color_hex || '#2563EB',
        width: 192,
        height: catHeight,
      });
    }
    for (const r of rules) {
      const polColor =
        r.polarity === 'AVOID' ? '#DC2626' : r.polarity === 'MUST' ? '#16A34A' : '#D97706';
      const ruleLabel = String(r.title || '');
      const ruleHeight = Math.max(54, 24 + countWrappedLines(ruleLabel, 24) * 18);
      layoutInputs.push({
        id: r.id,
        parent_id: r.category_id,
        kind: 'rule',
        label: ruleLabel,
        color_hex: r.stroke_color_hex || polColor,
        width: 244,
        height: ruleHeight,
      });
    }

    const layout = await rustBridge.computeTreeLayout(layoutInputs);
    const rustHealth = await rustBridge.health();

    return res.json({
      success: true,
      layoutEngine: rustHealth.ok ? 'rust-eh_core' : 'js-fallback',
      data: {
        profile: {
          haikalName: profile.haikal_name,
          haikalStyle: profile.haikal_style,
          partnerName: profile.partner_name,
          partnerNotes: profile.partner_notes,
          loveLanguages: profile.love_languages,
          redLines: profile.red_lines,
          comfortActions: profile.comfort_actions,
        },
        categories: categories.map((c) => ({
          id: c.id,
          parentId: c.parent_id,
          name: c.name,
          slug: c.slug,
          colorHex: c.color_hex,
          bgColorHex: c.bg_color_hex || '',
          strokeColorHex: c.stroke_color_hex || '',
        })),
        rules: rules.map((r) => ({
          id: r.id,
          categoryId: r.category_id,
          title: r.title,
          triggerCondition: r.trigger_condition,
          moodType: r.mood_type,
          polarity: r.polarity,
          requiredAction: r.required_action,
          forbiddenAction: r.forbidden_action,
          examplePhrase: r.example_phrase,
          bgColorHex: r.bg_color_hex || '',
          strokeColorHex: r.stroke_color_hex || '',
          severity: r.severity,
          confidence: r.confidence,
          sourceKind: r.source_kind,
          status: r.status,
          updatedAt: r.updated_at,
          evidence: evByRule[r.id] || [],
        })),
        layout,
      },
    });
  } catch (err) {
    console.error('[relation/tree] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/relation/rules/ingest (AI Auto-Categorize) ─────────────────────
router.post('/rules/ingest', requireAppKey, async (req, res) => {
  try {
    const rawText = String(req.body?.text || '').trim();
    if (!rawText) return res.status(400).json({ success: false, message: 'Teks aturan wajib diisi.' });

    const existingCats = db.prepare('SELECT name FROM rel_categories WHERE deleted = 0').all().map((c) => c.name);
    const existingRules = db
      .prepare("SELECT id, title, trigger_condition FROM rel_rules WHERE deleted = 0 AND status = 'active' LIMIT 40")
      .all();

    let structured = null;
    let usedAi = false;
    try {
      const prompt = `Kamu adalah arsitek data hubungan pribadi Haikal.
Klasifikasikan aturan baru berikut ke kategori yang paling tepat (pakai kategori yang ada bila cocok, atau buat kategori Bahasa Indonesia ringkas seperti "Ketika Jalan Jalan", "Saat Ngambek", "Komunikasi & Chat", "Hadiah & Kejutan").
Balas HANYA JSON valid:
{
  "category": "nama kategori",
  "title": "judul aturan lengkap & jelas tanpa memotong maksud",
  "triggerCondition": "kapan aturan berlaku",
  "moodType": "umum | ngambek_ringan | marah_tersinggung | marah_besar | menangis_merasa_bersalah | sakit_hati_kecewa | cemburu_kurang_perhatian | overwhelmed_butuh_ruang",
  "polarity": "MUST | AVOID | CONTEXT",
  "requiredAction": "yang wajib dilakukan",
  "forbiddenAction": "yang dilarang dilakukan",
  "examplePhrase": "contoh kalimat / sikap natural",
  "severity": 1-5,
  "duplicateOfId": null
}
Kategori saat ini: ${JSON.stringify(existingCats)}
Aturan aktif saat ini: ${JSON.stringify(existingRules)}
Aturan baru dari Haikal: "${rawText}"`;

      const aiRes = await gemini.callGemini({
        taskType: 'categorize',
        maxRetries: 2,
        timeoutMs: 18000,
        body: {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
            thinkingConfig: { thinkingLevel: 'minimal' },
          },
        },
      });
      structured = gemini.safeParseJsonObject(gemini.extractTextFromGemini(aiRes.data));
      usedAi = Boolean(structured);
    } catch {
      // Fallback heuristik lokal bila key pool belum diisi / habis
      const lower = rawText.toLowerCase();
      const cat =
        lower.includes('jalan') || lower.includes('hadiah') || lower.includes('tawar') || lower.includes('kasih')
          ? 'Ketika Jalan Jalan'
          : lower.includes('ngambek') || lower.includes('marah') || lower.includes('nangis')
            ? 'Saat Ngambek'
            : lower.includes('chat') || lower.includes('balas') || lower.includes('wa')
              ? 'Komunikasi & Chat'
              : 'Aturan Umum';
      const isAvoid = lower.includes('jangan') || lower.includes('ga suka') || lower.includes('gasuka') || lower.includes('hindari');
      structured = {
        category: cat,
        title: rawText,
        triggerCondition: rawText,
        moodType: lower.includes('nangis') ? 'menangis_merasa_bersalah' : lower.includes('ngambek') ? 'ngambek_ringan' : 'umum',
        polarity: isAvoid ? 'AVOID' : 'MUST',
        requiredAction: rawText,
        forbiddenAction: isAvoid ? rawText : '',
        examplePhrase: '',
        severity: 3,
      };
    }

    const catRow = findOrCreateCategory(structured.category || 'Aturan Umum');
    const id = `rule_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO rel_rules (
        id, category_id, title, trigger_condition, mood_type, polarity,
        required_action, forbidden_action, example_phrase, severity, confidence,
        source_kind, status, created_at, updated_at, deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 0)
    `).run(
      id,
      catRow.id,
      String(structured.title || rawText).trim(),
      String(structured.triggerCondition || '').trim(),
      String(structured.moodType || 'umum').trim(),
      ['MUST', 'AVOID', 'CONTEXT'].includes(structured.polarity) ? structured.polarity : 'MUST',
      String(structured.requiredAction || '').trim(),
      String(structured.forbiddenAction || '').trim(),
      String(structured.examplePhrase || '').trim(),
      Math.max(1, Math.min(5, Number(structured.severity || 3))),
      usedAi ? 0.92 : 0.65,
      usedAi ? 'ai_refined' : 'manual',
      now,
      now,
    );

    return res.json({
      success: true,
      usedAi,
      category: catRow.name,
      ruleId: id,
      rule: db.prepare('SELECT * FROM rel_rules WHERE id = ?').get(id),
    });
  } catch (err) {
    console.error('[relation/rules/ingest] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/categories/:id', requireAppKey, (req, res) => {
  const existing = db.prepare('SELECT * FROM rel_categories WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
  const b = req.body || {};
  const nextName = String(b.name ?? existing.name).trim() || existing.name;
  const bg = b.bgColorHex !== undefined ? String(b.bgColorHex || '').trim() : (existing.bg_color_hex || '');
  const stroke = b.strokeColorHex !== undefined ? String(b.strokeColorHex || '').trim() : (existing.stroke_color_hex || '');
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE rel_categories SET
      name = ?, slug = ?, bg_color_hex = ?, stroke_color_hex = ?, color_hex = ?, updated_at = ?
    WHERE id = ?
  `).run(nextName, slugify(nextName), bg, stroke, stroke || existing.color_hex, now, req.params.id);
  return res.json({ success: true, data: db.prepare('SELECT * FROM rel_categories WHERE id = ?').get(req.params.id) });
});

router.patch('/rules/:id', requireAppKey, (req, res) => {
  const existing = db.prepare('SELECT * FROM rel_rules WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Aturan tidak ditemukan.' });
  const b = req.body || {};
  let catId = existing.category_id;
  if (typeof b.categoryName === 'string' && b.categoryName.trim()) {
    catId = findOrCreateCategory(b.categoryName.trim()).id;
  }
  const bg = b.bgColorHex !== undefined ? String(b.bgColorHex || '').trim() : (existing.bg_color_hex || '');
  const stroke = b.strokeColorHex !== undefined ? String(b.strokeColorHex || '').trim() : (existing.stroke_color_hex || '');
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE rel_rules SET
      category_id = ?, title = ?, trigger_condition = ?, mood_type = ?, polarity = ?,
      required_action = ?, forbidden_action = ?, example_phrase = ?,
      bg_color_hex = ?, stroke_color_hex = ?, severity = ?, updated_at = ?
    WHERE id = ?
  `).run(
    catId,
    String(b.title ?? existing.title).trim(),
    String(b.triggerCondition ?? existing.trigger_condition).trim(),
    String(b.moodType ?? existing.mood_type).trim(),
    String(b.polarity ?? existing.polarity).trim(),
    String(b.requiredAction ?? existing.required_action).trim(),
    String(b.forbiddenAction ?? existing.forbidden_action).trim(),
    String(b.examplePhrase ?? existing.example_phrase).trim(),
    bg,
    stroke,
    Math.max(1, Math.min(5, Number(b.severity ?? existing.severity))),
    now,
    req.params.id,
  );
  return res.json({ success: true, data: db.prepare('SELECT * FROM rel_rules WHERE id = ?').get(req.params.id) });
});

router.delete('/rules/:id', requireAppKey, (req, res) => {
  db.prepare('UPDATE rel_rules SET deleted = 1, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);
  return res.json({ success: true });
});

// ─── Hybrid Search AI (Rust BM25 + Trigram + Optional Gemini Synthesis) ───────
router.post('/search', requireAppKey, async (req, res) => {
  try {
    const query = String(req.body?.query || '').trim();
    const mode = String(req.body?.mode || 'local');
    if (!query) return res.json({ success: true, hits: [], synthesis: null });
    const docs = buildSearchDocs();
    const hits = await rustBridge.hybridSearch(query, docs, 15);
    let synthesis = null;
    if (mode === 'ai' && hits.length > 0) {
      try {
        const aiRes = await gemini.callGemini({
          taskType: 'search_ai',
          body: {
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Jawab ringkas & akurat dalam Bahasa Indonesia berdasarkan hasil pencarian internal berikut (jangan mengarang di luar data):\nQuery: "${query}"\nHasil:\n${JSON.stringify(hits.slice(0, 8))}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              thinkingConfig: { thinkingLevel: 'minimal' },
            },
          },
        });
        synthesis = gemini.extractTextFromGemini(aiRes.data);
      } catch (e) {
        synthesis = `Mode offline (Search Rust lokal): ${e.message}`;
      }
    }
    return res.json({ success: true, mode, hits, synthesis });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Sessions & Messages ──────────────────────────────────────────────────────
router.get('/sessions', requireAppKey, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM rel_chat_sessions WHERE deleted = 0 ORDER BY updated_at DESC LIMIT 60')
    .all();
  return res.json({ success: true, data: rows });
});

router.post('/sessions', requireAppKey, (req, res) => {
  const id = `sess_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const title = String(req.body?.title || 'Sesi Baru').trim().slice(0, 80) || 'Sesi Baru';
  db.prepare(`
    INSERT INTO rel_chat_sessions (id, title, active_summary_id, total_messages, mood_tag, created_at, updated_at, deleted)
    VALUES (?, ?, NULL, 0, '', ?, ?, 0)
  `).run(id, title, now, now);
  return res.json({ success: true, data: db.prepare('SELECT * FROM rel_chat_sessions WHERE id = ?').get(id) });
});

router.delete('/sessions/:id', requireAppKey, (req, res) => {
  const sid = req.params.id;
  const now = new Date().toISOString();
  db.prepare('UPDATE rel_chat_sessions SET deleted = 1, updated_at = ? WHERE id = ?').run(now, sid);
  // Best-effort cleanup for media files belonging exclusively to this deleted session
  try {
    const msgs = db.prepare('SELECT media_json FROM rel_chat_messages WHERE session_id = ?').all(sid);
    const activeRows = db.prepare(`
      SELECT m.media_json FROM rel_chat_messages m
      INNER JOIN rel_chat_sessions s ON s.id = m.session_id
      WHERE s.deleted = 0 AND m.media_json != '[]' AND m.media_json != ''
    `).all();
    const activeFiles = new Set();
    for (const r of activeRows) {
      try {
        for (const item of JSON.parse(r.media_json || '[]')) {
          if (item?.url) activeFiles.add(path.basename(String(item.url)));
        }
      } catch {}
    }
    for (const m of msgs) {
      try {
        for (const item of JSON.parse(m.media_json || '[]')) {
          const base = item?.url ? path.basename(String(item.url)) : '';
          if (base && !activeFiles.has(base)) {
            const p = path.resolve(CHAT_MEDIA_DIR, base);
            if (p.startsWith(path.resolve(CHAT_MEDIA_DIR) + path.sep) && fs.existsSync(p)) {
              fs.unlinkSync(p);
            }
          }
        }
      } catch {}
    }
  } catch {}
  return res.json({ success: true });
});

router.get('/sessions/:id/messages', requireAppKey, (req, res) => {
  const sid = req.params.id;
  const session = db.prepare('SELECT * FROM rel_chat_sessions WHERE id = ?').get(sid);
  if (!session) return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan.' });
  const messages = db
    .prepare('SELECT * FROM rel_chat_messages WHERE session_id = ? ORDER BY seq_num ASC')
    .all(sid)
    .map((m) => {
      const reorgObj = gemini.safeParseJsonObject(m.reorg_json) || null;
      let reorgApplied = reorgObj?.reorgApplied || null;
      if (reorgApplied?.reorgId) {
        const hist = db.prepare('SELECT reverted FROM rel_reorg_history WHERE id = ?').get(reorgApplied.reorgId);
        if (hist) reorgApplied = { ...reorgApplied, reverted: Number(hist.reverted) === 1 };
      }
      return {
        id: m.id,
        sessionId: m.session_id,
        seqNum: m.seq_num,
        role: m.role,
        content: m.content,
        moodDiagnosis: gemini.safeParseJsonObject(m.mood_diagnosis_json) || null,
        citations: (() => { try { return JSON.parse(m.citations_json || '[]'); } catch { return []; } })(),
        proposal: gemini.safeParseJsonObject(m.proposal_json) || null,
        reorgApplied,
        reorgProposal: reorgObj?.reorgProposal || null,
        media: (() => { try { const arr = JSON.parse(m.media_json || '[]'); return Array.isArray(arr) ? arr : []; } catch { return []; } })(),
        createdAt: m.created_at,
      };
    });
  const latestSummary = db
    .prepare('SELECT * FROM rel_chat_summaries WHERE session_id = ? ORDER BY covers_to_seq DESC LIMIT 1')
    .get(sid);
  return res.json({
    success: true,
    session,
    latestSummary: latestSummary || null,
    messages,
  });
});

// ─── Reorg History, Apply Proposal & 1-Tap Revert ────────────────────────────
router.get('/reorg-history', requireAppKey, (_req, res) => {
  const rows = db
    .prepare('SELECT id, session_id, summary, changes_json, reverted, created_at FROM rel_reorg_history ORDER BY created_at DESC LIMIT 10')
    .all()
    .map((r) => ({
      reorgId: r.id,
      sessionId: r.session_id,
      summary: r.summary,
      changes: (() => { try { return JSON.parse(r.changes_json || '[]'); } catch { return []; } })(),
      reverted: Number(r.reverted) === 1,
      appliedAt: r.created_at,
    }));
  return res.json({ success: true, data: rows });
});

router.post('/reorg/apply', requireAppKey, (req, res) => {
  try {
    const actions = req.body?.reorgActions;
    const sessionId = String(req.body?.sessionId || '').trim();
    const messageId = String(req.body?.messageId || '').trim();
    if (!hasReorgActionItems(actions)) {
      return res.status(400).json({ success: false, message: 'Tidak ada aksi reorganisasi untuk diterapkan.' });
    }
    const applied = applyReorgActions(actions, sessionId);
    if (!applied) {
      return res.status(400).json({ success: false, message: 'Tidak ada perubahan valid yang bisa diterapkan (cek ID kategori/aturan).' });
    }
    if (messageId) {
      const msg = db.prepare('SELECT reorg_json FROM rel_chat_messages WHERE id = ?').get(messageId);
      if (msg) {
        const cur = gemini.safeParseJsonObject(msg.reorg_json) || {};
        db.prepare('UPDATE rel_chat_messages SET reorg_json = ? WHERE id = ?').run(
          JSON.stringify({ ...cur, reorgApplied: applied, reorgProposal: null }),
          messageId,
        );
      }
    }
    return res.json({ success: true, reorgApplied: applied });
  } catch (err) {
    console.error('[relation/reorg/apply] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/reorg/:id/revert', requireAppKey, (req, res) => {
  try {
    const result = revertReorgById(req.params.id);
    if (result?.error === 'NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Riwayat reorganisasi tidak ditemukan.' });
    }
    if (result?.error === 'ALREADY_REVERTED') {
      return res.status(409).json({ success: false, message: 'Perubahan ini sudah diurungkan sebelumnya.' });
    }
    if (result?.error === 'INVALID_SNAPSHOT') {
      return res.status(500).json({ success: false, message: 'Snapshot cadangan tidak valid.' });
    }
    return res.json({ success: true, reorg: result });
  } catch (err) {
    console.error('[relation/reorg/revert] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Serve Persisted Ruang Kita Chat Media ────────────────────────────────────
router.get('/media/:fileName', requireAppKey, (req, res) => {
  const fileName = String(req.params.fileName || '').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
    return res.status(400).json({ success: false, message: 'Nama file tidak valid.' });
  }
  const resolved = path.resolve(CHAT_MEDIA_DIR, fileName);
  const root = path.resolve(CHAT_MEDIA_DIR);
  if (!resolved.startsWith(root + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).json({ success: false, message: 'File media tidak ditemukan.' });
  }
  const ext = path.extname(fileName).toLowerCase();
  const mimeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.m4a': 'audio/mp4',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.aac': 'audio/aac',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.log': 'text/plain; charset=utf-8',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.zip': 'application/zip',
    '.rar': 'application/vnd.rar',
    '.7z': 'application/x-7z-compressed',
  };
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  return res.sendFile(resolved);
});

// ─── POST /api/relation/chat (Mandatory Parallel Tool-Calling + 25-Slot Summary) ───
router.post('/chat', requireAppKey, async (req, res) => {
  let createdSessionForTurn = false;
  let savedUserMsgId = null;
  let activeSessionIdForRollback = '';
  let prevTotalMessages = 0;
  try {
    let sessionId = String(req.body?.sessionId || '').trim();
    const userMessage = String(req.body?.message || '').trim();
    const rawMedia = Array.isArray(req.body?.media) ? req.body.media : [];
    const { savedMeta, geminiParts, skippedInlineNames } = saveChatMediaItems(rawMedia);
    if (!userMessage && savedMeta.length === 0) {
      return res.status(400).json({ success: false, message: 'Pesan atau media tidak boleh kosong.' });
    }
    const mediaTag = summarizeMediaLabel(savedMeta);
    const titleSeed = userMessage || mediaTag || 'Media Baru';

    const now = new Date().toISOString();
    let session = sessionId
      ? db.prepare('SELECT * FROM rel_chat_sessions WHERE id = ? AND deleted = 0').get(sessionId)
      : null;
    if (!session) {
      sessionId = `sess_${crypto.randomUUID().slice(0, 12)}`;
      createdSessionForTurn = true;
      db.prepare(`
        INSERT INTO rel_chat_sessions (id, title, active_summary_id, total_messages, mood_tag, created_at, updated_at, deleted)
        VALUES (?, ?, NULL, 0, '', ?, ?, 0)
      `).run(sessionId, titleSeed.slice(0, 46), now, now);
      session = db.prepare('SELECT * FROM rel_chat_sessions WHERE id = ?').get(sessionId);
    } else if (session.total_messages === 0) {
      db.prepare('UPDATE rel_chat_sessions SET title = ? WHERE id = ?').run(titleSeed.slice(0, 46), sessionId);
    }

    activeSessionIdForRollback = sessionId;
    prevTotalMessages = Number(session.total_messages || 0);
    const nextUserSeq = prevTotalMessages + 1;
    const userMsgId = `msg_${crypto.randomUUID().slice(0, 12)}`;
    savedUserMsgId = userMsgId;
    const mediaTokEst = savedMeta.reduce((s, m) => s + (m.kind === 'image' ? 350 : m.kind === 'video' ? 4000 : 1800), 0);
    db.prepare(`
      INSERT INTO rel_chat_messages (id, session_id, seq_num, role, content, media_json, token_estimate, created_at)
      VALUES (?, ?, ?, 'user', ?, ?, ?, ?)
    `).run(userMsgId, sessionId, nextUserSeq, userMessage, JSON.stringify(savedMeta), Math.ceil(userMessage.length / 3.6) + mediaTokEst + 4, now);
    db.prepare('UPDATE rel_chat_sessions SET total_messages = ?, updated_at = ? WHERE id = ?').run(nextUserSeq, now, sessionId);

    // Pack strict 25-slot context using Rust
    const latestSummary = db
      .prepare('SELECT * FROM rel_chat_summaries WHERE session_id = ? ORDER BY covers_to_seq DESC LIMIT 1')
      .get(sessionId);
    const allMsgs = db
      .prepare('SELECT seq_num, role, content, media_json FROM rel_chat_messages WHERE session_id = ? ORDER BY seq_num ASC')
      .all(sessionId)
      .map((m) => {
        let tag = '';
        try {
          const parsedM = JSON.parse(m.media_json || '[]');
          if (Array.isArray(parsedM) && parsedM.length > 0) tag = summarizeMediaLabel(parsedM);
        } catch {}
        const text = [String(m.content || '').trim(), tag].filter(Boolean).join('\n');
        return { seq_num: m.seq_num, role: m.role, content: text || '(media)' };
      });
    const packed = await rustBridge.packContext(
      latestSummary?.summary_text || null,
      Number(latestSummary?.covers_to_seq || 0),
      allMsgs,
    );

    const profile = ensureProfile();
    const systemInstruction = `Kamu adalah Relationship Intelligence Advisor pribadi untuk ${profile.haikal_name} (memahami pacarnya: ${profile.partner_name}).
Gaya komunikasi ${profile.haikal_name}: ${profile.haikal_style}.
ATURAN WAJIB ANTI-HALUSINASI:
1. Kamu DILARANG menebak atau langsung menjawab berdasarkan asumsi. Selalu panggil tool terlebih dahulu (panggil BEBERAPA tool secara paralel dalam 1 giliran untuk menghemat kuota harian!).
2. Analisis dulu konteks lingkungan dan JENIS EMOSI / MARAH secara akurat:
   - ngambek_ringan
   - marah_tersinggung
   - marah_besar
   - menangis_merasa_bersalah (mis. tertekan habis dimarahi, merasa bersalah)
   - sakit_hati_kecewa
   - cemburu_kurang_perhatian
   - overwhelmed_butuh_ruang
3. Cocokkan trigger kejadian dengan aturan & bukti kutipan WA dari hasil tool_call. Jika aturan belum ada di database, akui jujur "Belum tercatat di aturan" lalu beri langkah aman low-risk + ajukan pertanyaan klarifikasi singkat.
4. Gunakan Bahasa Indonesia hangat, tegas, praktis, tidak menghakimi.
5. Jika kamu menemukan aturan baru yang pantas dicatat dari pesan Haikal, sertakan objek "ruleProposal" di JSON agar bisa dikonfirmasi 1-tap.
6. KEMAMPUAN REORGANISASI TREE (Audit, Koreksi & Rapikan Kategori/Aturan):
   - Kapan pun Haikal meminta audit/koreksi/rapikan/gabungkan/pindahkan/ganti nama kategori atau aturan (atau menyinggung struktur tree/pohon), WAJIB panggil tool get_category_tree di giliran pertama agar kamu melihat ID kategori (cat_*) dan ID aturan (rule_*) serta isi lengkapnya.
   - Analisa apakah ada kategori yang terbagi padahal satu tema (mis. "Hadiah & Kejutan" vs "Ketika Jalan Jalan" jika isinya mirip), nama kategori kurang jelas, aturan salah tempat, atau aturan benar-benar duplikat.
   - Jelaskan analisa & alasan saranmu di "replyText" secara jelas.
   - Jika Haikal secara eksplisit meminta mengoreksi/merapikan/menggabungkan/memindahkan/mengganti nama tree, set "reorgActions.applyNow": true agar server langsung mengeksekusinya secara atomik (dilengkapi fitur Urungkan/Undo 1-tap).
   - Jika kamu hanya memberi usulan perapian tambahan saat obrolan curhat biasa, set "reorgActions.applyNow": false.
   - Jangan pernah memotong teks aturan saat menggabungkan (mergeRules hanya untuk aturan yang benar-benar duplikat; jika aturannya berbeda nuansa, biarkan terpisah dan cukup satukan kategorinya lewat mergeCategories atau moveRules).
7. ANALISA MULTIMODAL (Foto, Video, Audio, Voice Note):
   - Jika Haikal melampirkan foto, video, audio, atau Voice Note (VN), perhatikan/dengarkan isi, konteks visual, kata-kata, serta nada emosinya secara langsung sebelum menjawab.
   - Cocokkan temuan dari media dengan profil & aturan hubungan di database lewat tool_call.

Format output akhir (HANYA JSON valid setelah selesai tool_call):
{
  "replyText": "penjelasan lengkap, hangat, langkah demi langkah yang langsung bisa dipakai Haikal",
  "moodDiagnosis": {
    "moodType": "salah satu kode emosi di atas",
    "moodLabel": "label ramah",
    "severity": 1-5,
    "triggerMatch": "cocok/tidak dengan aturan mana & alasan singkat"
  },
  "dos": ["aksi wajib 1", "aksi wajib 2"],
  "donts": ["hindari 1", "hindari 2"],
  "suggestedMessage": "contoh draf pesan WA natural gaya Haikal",
  "citations": [{"id": "rule_xxx", "label": "Judul Aturan / Bukti WA"}],
  "clarifyingQuestions": ["pertanyaan jika konteks kurang"],
  "ruleProposal": null,
  "reorgActions": null
}
Catatan struktur jika "reorgActions" diisi (bukan null):
{
  "applyNow": true,
  "summary": "ringkasan singkat hasil perapian tree",
  "renameCategories": [{"categoryId": "cat_xxx", "categoryName": "Nama Lama", "newName": "Nama Baru"}],
  "mergeCategories": [{"sourceCategoryId": "cat_asal", "sourceCategoryName": "Nama Asal", "targetCategoryId": "cat_tujuan", "targetCategoryName": "Nama Tujuan"}],
  "moveRules": [{"ruleId": "rule_xxx", "targetCategoryId": "cat_tujuan", "targetCategoryName": "Nama Tujuan"}],
  "mergeRules": [{"keepRuleId": "rule_utama", "removeRuleIds": ["rule_duplikat"], "newTitle": "opsional", "newTriggerCondition": "opsional", "newRequiredAction": "opsional", "newForbiddenAction": "opsional", "newExamplePhrase": "opsional", "newPolarity": "MUST"}]
}`;

    const contents = packed.slots.map((s, idx) => {
      const isLatestUser = idx === packed.slots.length - 1 && s.role === 'user';
      const baseText =
        s.role === 'system_summary'
          ? `[RINGKASAN KUMULATIF SESI SEBELUMNYA]\n${s.content}`
          : s.content;
      const parts = [{ text: baseText }];
      if (isLatestUser && geminiParts.length > 0) {
        for (const p of geminiParts) parts.push(p);
      }
      if (isLatestUser && skippedInlineNames.length > 0) {
        parts.push({
          text: `[Catatan server: file terlalu besar untuk analisis inline: ${skippedInlineNames.join(', ')}. Minta Haikal merangkum isinya jika perlu.]`,
        });
      }
      return {
        role: s.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    const toolLogs = [];
    let finalJson = null;

    const queryForFallback = userMessage || mediaTag || 'situasi hubungan';
    const isReorgIntent = /koreksi|rapik|gabung|satukan|pindah|rename|ganti nama|kategori|tree|pohon|duplikat|organis|susun ulang/i.test(userMessage);

    let executed = [];
    let turn1ModelParts = null;

    if (isReorgIntent) {
      // Fast quota-saving path for tree reorganization:
      // Fetch exact live tree + profile locally (0ms, 0 RPD), then call Gemini ONCE with thinkingLevel='low'.
      executed = await Promise.all([
        executeLocalTool('get_relationship_profile', {}, sessionId),
        executeLocalTool('get_category_tree', {}, sessionId),
      ]);
      for (const ex of executed) toolLogs.push(ex);
    } else {
      // Turn 1: Fast Parallel Tool Calling Gate (minimal thinking = ~6s instead of >40s!)
      let calls = [];
      try {
        const turn1 = await gemini.callGemini({
          taskType: 'chat_plan',
          maxRetries: 2,
          timeoutMs: 18000,
          body: {
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents,
            tools: RELATION_TOOLS,
            toolConfig: { functionCallingConfig: { mode: 'ANY' } },
            generationConfig: {
              temperature: 0.2,
              thinkingConfig: { thinkingLevel: 'minimal' },
            },
          },
        });
        calls = gemini.extractFunctionCallsFromGemini(turn1.data);
        turn1ModelParts = turn1.data?.candidates?.[0]?.content?.parts || null;
      } catch (t1Err) {
        console.warn('[relation/chat] Turn 1 fallback to local tools:', t1Err.message);
      }
      if (calls.length === 0) {
        turn1ModelParts = null;
        calls = [
          { name: 'get_relationship_profile', args: {} },
          { name: 'search_rules', args: { query: queryForFallback, limit: 8 } },
          { name: 'get_recent_incidents', args: { days: 30 } },
          { name: 'search_past_conversations', args: { query: queryForFallback } },
        ];
      }
      executed = await Promise.all(calls.map((c) => executeLocalTool(c.name, c.args, sessionId)));
      for (const ex of executed) toolLogs.push(ex);
    }

    // Build Turn 2 contents safely:
    // Only emit functionCall/functionResponse pairs when Turn 1 actually came from Gemini (preserves thoughtSignature).
    let turn2Contents;
    if (turn1ModelParts && turn1ModelParts.length > 0) {
      const fnResponseParts = executed.map((ex) => ({
        functionResponse: {
          name: ex.name,
          response: { content: ex.result },
        },
      }));
      turn2Contents = [
        ...contents,
        { role: 'model', parts: turn1ModelParts },
        { role: 'user', parts: fnResponseParts },
      ];
    } else {
      const localContextText = executed
        .map((ex) => `[HASIL TOOL ${ex.name}]\n${JSON.stringify(ex.result)}`)
        .join('\n\n');
      turn2Contents = [
        ...contents,
        {
          role: 'user',
          parts: [
            {
              text: `[DATA LENGKAP DARI SERVER — gunakan ID cat_* & rule_* ini secara akurat untuk analisa & reorgActions]\n${localContextText}`,
            },
          ],
        },
      ];
    }

    // Turn 2: Deep Analysis & Grounded JSON Synthesis (low thinking to avoid 45s+ stalls)
    const turn2 = await gemini.callGemini({
      taskType: 'chat_synth',
      maxRetries: 3,
      timeoutMs: 24000,
      body: {
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: turn2Contents,
        tools: RELATION_TOOLS,
        toolConfig: { functionCallingConfig: { mode: 'NONE' } },
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      },
    });

    finalJson = gemini.safeParseJsonObject(gemini.extractTextFromGemini(turn2.data)) || {
      replyText: gemini.extractTextFromGemini(turn2.data) || 'Maaf, respons belum bisa diformat.',
      moodDiagnosis: { moodType: 'ngambek_ringan', moodLabel: 'Perlu Dicek', severity: 3, triggerMatch: '' },
      dos: [],
      donts: [],
      suggestedMessage: '',
      citations: [],
      clarifyingQuestions: [],
      ruleProposal: null,
      reorgActions: null,
    };

    // Execute AI tree reorganization atomically if requested with applyNow: true
    let reorgApplied = null;
    let reorgProposal = null;
    const rawReorg = finalJson.reorgActions;
    if (rawReorg && typeof rawReorg === 'object' && hasReorgActionItems(rawReorg)) {
      if (rawReorg.applyNow === true) {
        const reorgStarted = Date.now();
        try {
          reorgApplied = applyReorgActions(rawReorg, sessionId);
          if (reorgApplied) {
            toolLogs.push({
              name: 'reorganize_tree',
              args: { summary: reorgApplied.summary, changeCount: reorgApplied.changes.length },
              result: reorgApplied,
              latencyMs: Date.now() - reorgStarted,
              summary: `${reorgApplied.changes.length} perubahan diterapkan`,
            });
          }
        } catch (reorgErr) {
          console.error('[relation/reorg] Failed:', reorgErr.message);
          reorgProposal = { ...rawReorg, applyNow: false, error: reorgErr.message };
        }
      } else {
        reorgProposal = rawReorg;
      }
    }

    // Save assistant message + tool audit logs
    const asstSeq = nextUserSeq + 1;
    const asstMsgId = `msg_${crypto.randomUUID().slice(0, 12)}`;
    const asstNow = new Date().toISOString();
    const replyText = String(finalJson.replyText || '');

    db.prepare(`
      INSERT INTO rel_chat_messages (
        id, session_id, seq_num, role, content, mood_diagnosis_json, citations_json, proposal_json, reorg_json, token_estimate, created_at
      ) VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      asstMsgId,
      sessionId,
      asstSeq,
      replyText,
      JSON.stringify(finalJson.moodDiagnosis || {}),
      JSON.stringify(finalJson.citations || []),
      JSON.stringify(finalJson.ruleProposal || {}),
      JSON.stringify({ reorgApplied, reorgProposal }),
      Math.ceil(replyText.length / 3.6) + 4,
      asstNow,
    );
    db.prepare('UPDATE rel_chat_sessions SET total_messages = ?, mood_tag = ?, updated_at = ? WHERE id = ?').run(
      asstSeq,
      String(finalJson.moodDiagnosis?.moodType || ''),
      asstNow,
      sessionId,
    );

    const insertAudit = db.prepare(`
      INSERT INTO rel_tool_audit_logs (id, assistant_msg_id, tool_name, args_json, result_summary, latency_ms, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const log of toolLogs) {
      insertAudit.run(
        crypto.randomUUID(),
        asstMsgId,
        log.name,
        JSON.stringify(log.args || {}),
        log.summary,
        log.latencyMs,
        asstNow,
      );
    }

    // Automatic Rolling Summary Check at turn 25 (or every 24 new msgs after last summary)
    const updatedMsgs = db
      .prepare('SELECT seq_num, role, content FROM rel_chat_messages WHERE session_id = ? ORDER BY seq_num ASC')
      .all(sessionId);
    const rePack = await rustBridge.packContext(
      latestSummary?.summary_text || null,
      Number(latestSummary?.covers_to_seq || 0),
      updatedMsgs,
    );
    let summaryCreated = false;
    if (rePack.needs_summary && rePack.summary_range_end) {
      try {
        const rangeRows = updatedMsgs.filter(
          (m) => m.seq_num >= rePack.summary_range_start && m.seq_num <= rePack.summary_range_end,
        );
        const sumPrompt = `Buat ringkasan kumulatif padat & akurat untuk memori 25-slot Relationship Advisor.
Ringkasan sebelumnya: ${latestSummary?.summary_text || '(belum ada)'}
Pesan baru (${rePack.summary_range_start}–${rePack.summary_range_end}):
${rangeRows.map((m) => `#${m.seq_num} ${m.role}: ${m.content}`).join('\n')}
Balas HANYA JSON:
{"summaryText":"ringkasan padat Bahasa Indonesia","partnerEmotionalStates":[],"rulesApplied":[],"whatWorked":[],"whatFailed":[],"openThreads":[]}`;
        const sumRes = await gemini.callGemini({
          taskType: 'summary_25',
          body: {
            contents: [{ role: 'user', parts: [{ text: sumPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
              thinkingConfig: { thinkingLevel: 'low' },
            },
          },
        });
        const sumObj = gemini.safeParseJsonObject(gemini.extractTextFromGemini(sumRes.data));
        if (sumObj?.summaryText) {
          const sumId = `sum_${crypto.randomUUID().slice(0, 10)}`;
          db.prepare(`
            INSERT INTO rel_chat_summaries (id, session_id, covers_from_seq, covers_to_seq, summary_json, summary_text, created_at)
            VALUES (?, ?, 1, ?, ?, ?, ?)
          `).run(sumId, sessionId, rePack.summary_range_end, JSON.stringify(sumObj), sumObj.summaryText, new Date().toISOString());
          db.prepare('UPDATE rel_chat_sessions SET active_summary_id = ? WHERE id = ?').run(sumId, sessionId);
          summaryCreated = true;
        }
      } catch (e) {
        console.warn('[relation/summary_25] skipped:', e.message);
      }
    }

    return res.json({
      success: true,
      sessionId,
      userMessageId: userMsgId,
      userMedia: savedMeta,
      messageId: asstMsgId,
      seqNum: asstSeq,
      contextSlotsUsed: packed.total_slots,
      summaryCreated,
      toolsCalled: toolLogs.map((t) => ({ name: t.name, summary: t.summary, latencyMs: t.latencyMs })),
      reorgApplied,
      reorgProposal,
      data: finalJson,
      pool: (() => {
        const ov = gemini.getPoolOverview();
        return { activeKeys: ov.activeKeys, totalRpdRemaining: ov.totalRpdRemaining, nextResetIso: ov.nextResetIso };
      })(),
    });
  } catch (err) {
    console.error('[relation/chat] Error:', err.message);
    if (savedUserMsgId && activeSessionIdForRollback) {
      try {
        db.prepare('DELETE FROM rel_chat_messages WHERE id = ?').run(savedUserMsgId);
        if (createdSessionForTurn) {
          db.prepare('DELETE FROM rel_chat_sessions WHERE id = ?').run(activeSessionIdForRollback);
        } else {
          db.prepare('UPDATE rel_chat_sessions SET total_messages = ? WHERE id = ?').run(
            prevTotalMessages,
            activeSessionIdForRollback,
          );
        }
      } catch {}
    }
    const isBusy = err.status === 503 || /high demand|timeout/i.test(err.message || '');
    const httpStatus = err.code === 'all_rpd_exhausted' ? 429 : isBusy ? 503 : 500;
    const friendlyMsg =
      err.status === 503 || /high demand/i.test(err.message || '')
        ? 'Server Gemini Helium sedang sibuk (high demand). Silakan kirim ulang beberapa detik lagi.'
        : /timeout/i.test(err.message || '')
          ? 'Koneksi ke Gemini Helium melewati batas waktu (timeout). Silakan coba ulang sebentar lagi.'
          : err.message;
    return res.status(httpStatus).json({
      success: false,
      code: err.code || (isBusy ? 'AI_BUSY' : 'CHAT_ERROR'),
      nextResetIso: err.nextResetIso || null,
      message: friendlyMsg,
    });
  }
});

// ─── Batch WhatsApp Screenshot Importer -> Rules (Staging Review) ─────────────
router.post('/wa-import', requireAppKey, async (req, res) => {
  try {
    const images = Array.isArray(req.body?.images) ? req.body.images.slice(0, 10) : [];
    const batchLabel = String(req.body?.batchLabel || 'Batch Screenshot WA').trim().slice(0, 80);
    if (!images.length) {
      return res.status(400).json({ success: false, message: 'Pilih minimal 1 screenshot WhatsApp.' });
    }

    const importId = `wa_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO rel_wa_imports (id, batch_label, image_count, extracted_msgs, extracted_rules, status, error_message, payload_json, created_at, updated_at)
      VALUES (?, ?, ?, 0, 0, 'processing', '', '{}', ?, ?)
    `).run(importId, batchLabel, images.length, now, now);

    // Chunk 1-2 screenshots per Gemini request for high OCR accuracy & TPM safety
    const batches = [];
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (!img?.base64) continue;
      const visionPrompt = `Analisis screenshot chat WhatsApp ini dengan SANGAT TELITI.
Aturan identifikasi pengirim:
- Pengirim "ME" (Haikal): bubble di sisi KANAN dan ADA tanda centang (1 abu, 2 abu, atau 2 biru). Termasuk stiker, gambar, video, atau audio di kanan yang punya centang. Biasanya warna bubble hijau.
- Pengirim "PARTNER" (Pacar): bubble di sisi KIRI dan TIDAK ADA centang. Biasanya warna bubble abu-abu/putih.
- Tanggal: baca chip tanggal hitam/abu di atas tengah atau tengah layar (mis. "HARI INI", "KEMARIN", "18 Des 2026") dan sematkan sebagai date_iso untuk pesan di bawahnya.
- Jam: baca jam pada setiap bubble (HH:MM).
- Jika ada kotak balasan/quote, tulis di quoted_text.

Balas HANYA JSON valid array of objects:
{"messages":[{"sender":"ME|PARTNER","side":"right|left","has_checkmark":true|false,"bubble_tone":"green|gray|white","date_iso":"YYYY-MM-DD atau teks asli","time_text":"HH:MM","media_type":"text|sticker|image|video|audio","quoted_text":"","body_text":"isi pesan persis"}]}
Jangan lewati stiker/gambar/video/audio (tulis misalnya "[stiker]", "[gambar]", "[audio 0:12]").`;

      const aiRes = await gemini.callGemini({
        taskType: 'wa_ocr',
        body: {
          contents: [
            {
              role: 'user',
              parts: [
                { text: visionPrompt },
                { inline_data: { mime_type: img.mimeType || 'image/jpeg', data: img.base64 } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            thinkingConfig: { thinkingLevel: 'low' },
          },
        },
        timeoutMs: 60000,
      });
      const parsed = gemini.safeParseJsonObject(gemini.extractTextFromGemini(aiRes.data));
      batches.push(Array.isArray(parsed?.messages) ? parsed.messages : []);
    }

    // Rust LCS overlap stitching & dual-signal sender verification
    const stitched = await rustBridge.stitchWaBatches(batches);
    const insMsg = db.prepare(`
      INSERT INTO rel_wa_messages (
        id, import_id, screenshot_index, sender, sender_confidence,
        date_iso, time_text, media_type, quoted_text, body_text, seq_order, raw_signals_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const savedMsgs = [];
    for (let i = 0; i < stitched.messages.length; i++) {
      const m = stitched.messages[i];
      const msgId = `wam_${crypto.randomUUID().slice(0, 10)}`;
      insMsg.run(
        msgId,
        importId,
        Number(m.screenshot_index || 0),
        m.sender || 'UNKNOWN',
        Number(m.sender_confidence || 0.8),
        m.date_iso || '',
        m.time_text || '',
        m.media_type || 'text',
        m.quoted_text || '',
        m.body_text || '',
        i + 1,
        JSON.stringify({ side: m.side, has_checkmark: m.has_checkmark, bubble_tone: m.bubble_tone }),
      );
      savedMsgs.push({ id: msgId, ...m, seqOrder: i + 1 });
    }

    // Extract micro-rules from stitched transcript
    const transcript = savedMsgs
      .map((m) => `[${m.id}] (${m.date_iso} ${m.time_text}) ${m.sender}${m.quoted_text ? ` [membalas: "${m.quoted_text}"]` : ''}: ${m.body_text}`)
      .join('\n');

    const rulePrompt = `Ekstrak SEMUA aturan hubungan, kebiasaan, kesukaan, ketidaksukaan, pemicu ngambek/marah, dan cara menghadapinya — SEKECIL APAPUN — dari transkrip WhatsApp berikut.
ME = Haikal, PARTNER = pacar Haikal.
Balas HANYA JSON valid:
{"rules":[{"category":"Ketika Jalan Jalan / Saat Ngambek / Komunikasi & Chat / ...","title":"ringkas","triggerCondition":"","moodType":"umum|ngambek_ringan|marah_tersinggung|marah_besar|menangis_merasa_bersalah|sakit_hati_kecewa|cemburu_kurang_perhatian|overwhelmed_butuh_ruang","polarity":"MUST|AVOID|CONTEXT","requiredAction":"","forbiddenAction":"","examplePhrase":"","severity":1-5,"evidenceMsgIds":["wam_..."],"evidenceQuote":"kutipan asli","eventDate":"","eventTime":""}]}
Transkrip:\n${transcript}`;

    const ruleRes = await gemini.callGemini({
      taskType: 'rule_extract',
      body: {
        contents: [{ role: 'user', parts: [{ text: rulePrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.15,
          thinkingConfig: { thinkingLevel: 'medium' },
        },
      },
      timeoutMs: 60000,
    });
    const extracted = gemini.safeParseJsonObject(gemini.extractTextFromGemini(ruleRes.data));
    const candidateRules = Array.isArray(extracted?.rules) ? extracted.rules : [];

    db.prepare(`
      UPDATE rel_wa_imports SET extracted_msgs = ?, extracted_rules = ?, status = 'review', payload_json = ?, updated_at = ?
      WHERE id = ?
    `).run(
      savedMsgs.length,
      candidateRules.length,
      JSON.stringify({
        duplicatesRemoved: stitched.duplicates_removed,
        lowConfidenceCount: stitched.low_confidence_count,
        candidateRules,
      }),
      new Date().toISOString(),
      importId,
    );

    return res.json({
      success: true,
      importId,
      duplicatesRemoved: stitched.duplicates_removed,
      lowConfidenceCount: stitched.low_confidence_count,
      messages: savedMsgs,
      candidateRules,
    });
  } catch (err) {
    console.error('[relation/wa-import] Error:', err.message);
    return res.status(err.code === 'all_rpd_exhausted' ? 429 : 500).json({
      success: false,
      code: err.code || 'WA_IMPORT_ERROR',
      message: err.message,
    });
  }
});

router.get('/wa-imports', requireAppKey, (_req, res) => {
  const rows = db.prepare('SELECT id, batch_label, image_count, extracted_msgs, extracted_rules, status, created_at FROM rel_wa_imports ORDER BY created_at DESC LIMIT 20').all();
  return res.json({ success: true, data: rows });
});

router.post('/wa-import/:id/commit', requireAppKey, (req, res) => {
  const imp = db.prepare('SELECT * FROM rel_wa_imports WHERE id = ?').get(req.params.id);
  if (!imp) return res.status(404).json({ success: false, message: 'Import tidak ditemukan.' });
  const selected = Array.isArray(req.body?.rules) ? req.body.rules : [];
  const now = new Date().toISOString();
  const insertedIds = [];

  for (const r of selected) {
    if (!r || !r.title) continue;
    const cat = findOrCreateCategory(r.category || 'Dari Chat WA');
    const ruleId = `rule_${crypto.randomUUID().slice(0, 10)}`;
    db.prepare(`
      INSERT INTO rel_rules (
        id, category_id, title, trigger_condition, mood_type, polarity,
        required_action, forbidden_action, example_phrase, severity, confidence,
        source_kind, status, created_at, updated_at, deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.88, 'wa_import', 'active', ?, ?, 0)
    `).run(
      ruleId,
      cat.id,
      String(r.title).trim(),
      String(r.triggerCondition || '').trim(),
      String(r.moodType || 'umum').trim(),
      ['MUST', 'AVOID', 'CONTEXT'].includes(r.polarity) ? r.polarity : 'MUST',
      String(r.requiredAction || '').trim(),
      String(r.forbiddenAction || '').trim(),
      String(r.examplePhrase || '').trim(),
      Math.max(1, Math.min(5, Number(r.severity || 3))),
      now,
      now,
    );
    if (r.evidenceQuote) {
      db.prepare(`
        INSERT INTO rel_rule_evidence (id, rule_id, wa_msg_id, sender, quote_text, event_date, event_time, note, created_at)
        VALUES (?, ?, ?, 'PARTNER', ?, ?, ?, 'Ekstraksi Screenshot WA', ?)
      `).run(
        crypto.randomUUID(),
        ruleId,
        Array.isArray(r.evidenceMsgIds) && r.evidenceMsgIds[0] ? r.evidenceMsgIds[0] : null,
        String(r.evidenceQuote),
        String(r.eventDate || ''),
        String(r.eventTime || ''),
        now,
      );
    }
    insertedIds.push(ruleId);
  }

  db.prepare("UPDATE rel_wa_imports SET status = 'committed', updated_at = ? WHERE id = ?").run(now, req.params.id);
  return res.json({ success: true, committedCount: insertedIds.length, ruleIds: insertedIds });
});

module.exports = router;
