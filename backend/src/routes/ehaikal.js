const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const db = require('../db/database');
const { requireAppKey } = require('../middleware/appAuth');
const { getCachedApkFileMeta } = require('../utils/apkMeta');

const RELEASES_DIR = path.resolve(__dirname, '../../releases');
const LATEST_APK = path.join(RELEASES_DIR, 'E-Haikals-latest.apk');

function readPrefsMap() {
  const rows = db.prepare('SELECT key, value FROM app_preferences').all();
  return rows.reduce((acc, r) => {
    acc[r.key] = r.value;
    return acc;
  }, {});
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// ─── GET /api/ehaikal/config ──────────────────────────────────────────────────
router.get('/config', (_req, res) => {
  try {
    const prefs = readPrefsMap();
    let apkInfo = {
      available: false,
      versionName: prefs.apk_version_name || '1.0.0',
      versionCode: Number(prefs.apk_version_code || 5),
      releaseNotes: prefs.apk_release_notes || '',
      sizeBytes: 0,
      sha256: '',
      downloadUrl: '/api/ehaikal/apk/download',
      downloadPath: '/dash',
    };

    const cachedApk = getCachedApkFileMeta(LATEST_APK);
    if (cachedApk) {
      apkInfo = {
        ...apkInfo,
        available: true,
        sizeBytes: cachedApk.sizeBytes,
        sha256: cachedApk.sha256,
        updatedAt: cachedApk.updatedAt,
      };
    }

    return res.json({
      success: true,
      data: {
        weatherCity: prefs.weather_city || 'Muara Enim',
        weatherLat: Number(prefs.weather_lat || -3.6667),
        weatherLon: Number(prefs.weather_lon || 103.7500),
        socialTiktok: prefs.social_tiktok || '@shakaru25',
        socialInstagram: prefs.social_instagram || '@haikal_mabrur',
        socialYoutube: prefs.social_youtube || '@AnakTentaraIDN',
        spotifyClientId: prefs.spotify_client_id || '',
        favoriteApps: parseJsonSafe(prefs.favorite_apps, []),
        newsCategories: parseJsonSafe(prefs.news_categories, [
          'Teknologi & AI',
          'Coding & Dev',
          'Finansial',
          'Berita Indonesia',
        ]),
        appThemeDark: prefs.app_theme_dark === 'true',
        apkLatest: apkInfo,
      },
    });
  } catch (err) {
    console.error('[ehaikal] Config error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/ehaikal/apk/download ────────────────────────────────────────────
router.get('/apk/download', (req, res) => {
  if (!fs.existsSync(LATEST_APK)) {
    return res.status(404).json({ success: false, message: 'File APK belum tersedia.' });
  }
  const prefs = readPrefsMap();
  const version = prefs.apk_version_name || '1.0.0';
  const st = fs.statSync(LATEST_APK);
  const total = st.size;

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="E-Haikals-v${version}.apk"`);
  res.setHeader('Accept-Ranges', 'bytes');

  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (!match) {
      res.setHeader('Content-Range', `bytes */${total}`);
      return res.status(416).end();
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? parseInt(match[2], 10) : total - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || end < start) {
      res.setHeader('Content-Range', `bytes */${total}`);
      return res.status(416).end();
    }
    const safeEnd = Math.min(end, total - 1);
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${total}`);
    res.setHeader('Content-Length', safeEnd - start + 1);
    return fs.createReadStream(LATEST_APK, { start, end: safeEnd }).pipe(res);
  }

  res.setHeader('Content-Length', total);
  return fs.createReadStream(LATEST_APK).pipe(res);
});

// ─── POST /api/ehaikal/device-apps ────────────────────────────────────────────
router.post('/device-apps', requireAppKey, (req, res) => {
  try {
    const apps = Array.isArray(req.body?.apps) ? req.body.apps : [];
    const cleaned = apps
      .filter((a) => a && a.packageName)
      .slice(0, 250)
      .map((a) => ({
        packageName: String(a.packageName).slice(0, 140),
        appName: String(a.appName || a.packageName).slice(0, 100),
      }));

    db.prepare(`
      INSERT INTO app_preferences (key, value, updated_at)
      VALUES ('device_apps_catalog', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(JSON.stringify(cleaned), new Date().toISOString());

    return res.json({ success: true, count: cleaned.length });
  } catch (err) {
    console.error('[ehaikal] Device apps error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

function mergeCollection(table, items, mapInsert) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (!item || !item.id || !item.updatedAt) continue;
    const existing = db.prepare(`SELECT updated_at FROM ${table} WHERE id = ?`).get(item.id);
    if (!existing || String(item.updatedAt) >= String(existing.updated_at)) {
      mapInsert(item);
    }
  }
}

// ─── GET /api/ehaikal/sync ────────────────────────────────────────────────────
router.get('/sync', requireAppKey, (_req, res) => {
  try {
    const goals = db.prepare('SELECT * FROM savings_goals ORDER BY updated_at DESC').all();
    const transactions = db.prepare('SELECT * FROM savings_transactions ORDER BY created_at DESC').all();
    const debts = db.prepare('SELECT * FROM debts ORDER BY updated_at DESC').all();
    const notes = db.prepare('SELECT * FROM whiteboard_notes ORDER BY updated_at DESC').all();
    const reminders = db.prepare('SELECT * FROM reminders ORDER BY updated_at DESC').all();
    const prefs = db.prepare('SELECT * FROM app_preferences').all();

    return res.json({
      success: true,
      serverTime: new Date().toISOString(),
      data: {
        savingsGoals: goals.map((g) => ({
          id: g.id,
          title: g.title,
          category: g.category,
          targetAmount: g.target_amount,
          currentAmount: g.current_amount,
          icon: g.icon,
          colorHex: g.color_hex,
          completed: Boolean(g.completed),
          completedAt: g.completed_at || null,
          completionNote: g.completion_note || '',
          updatedAt: g.updated_at,
          deleted: Boolean(g.deleted),
        })),
        savingsTransactions: transactions.map((t) => ({
          id: t.id,
          goalId: t.goal_id,
          amount: t.amount,
          type: t.type,
          note: t.note,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
          deleted: Boolean(t.deleted),
        })),
        debts: debts.map((d) => ({
          id: d.id,
          personName: d.person_name,
          direction: d.direction,
          amount: d.amount,
          paidAmount: d.paid_amount,
          note: d.note,
          dueDate: d.due_date,
          settled: Boolean(d.settled),
          createdAt: d.created_at,
          updatedAt: d.updated_at,
          deleted: Boolean(d.deleted),
        })),
        whiteboardNotes: notes.map((n) => ({
          id: n.id,
          title: n.title,
          canvasJson: n.canvas_json,
          backgroundStyle: n.background_style,
          updatedAt: n.updated_at,
          deleted: Boolean(n.deleted),
        })),
        reminders: reminders.map((r) => ({
          id: r.id,
          title: r.title,
          note: r.note || '',
          kind: r.kind || 'todo',
          dueAt: r.due_at || null,
          repeatRule: r.repeat_rule || 'none',
          priority: r.priority || 'normal',
          completed: Boolean(r.completed),
          soundEnabled: Boolean(r.sound_enabled),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          deleted: Boolean(r.deleted),
        })),
        preferences: prefs.reduce((acc, row) => {
          acc[row.key] = row.value;
          return acc;
        }, {}),
      },
    });
  } catch (err) {
    console.error('[ehaikal] Sync GET error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/ehaikal/sync ───────────────────────────────────────────────────
router.post('/sync', requireAppKey, (req, res) => {
  try {
    const payload = req.body || {};

    const upsertGoal = db.prepare(`
      INSERT INTO savings_goals (id, title, category, target_amount, current_amount, icon, color_hex, completed, completed_at, completion_note, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        category = excluded.category,
        target_amount = excluded.target_amount,
        current_amount = excluded.current_amount,
        icon = excluded.icon,
        color_hex = excluded.color_hex,
        completed = excluded.completed,
        completed_at = excluded.completed_at,
        completion_note = excluded.completion_note,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted
    `);

    mergeCollection('savings_goals', payload.savingsGoals, (g) => {
      upsertGoal.run(
        String(g.id),
        String(g.title || 'Tabungan'),
        String(g.category || 'General'),
        Number(g.targetAmount || 0),
        Number(g.currentAmount || 0),
        String(g.icon || 'wallet'),
        String(g.colorHex || '#3B82F6'),
        g.completed ? 1 : 0,
        g.completedAt ? String(g.completedAt) : null,
        String(g.completionNote || ''),
        String(g.updatedAt),
        g.deleted ? 1 : 0,
      );
    });

    const upsertTx = db.prepare(`
      INSERT INTO savings_transactions (id, goal_id, amount, type, note, created_at, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        goal_id = excluded.goal_id,
        amount = excluded.amount,
        type = excluded.type,
        note = excluded.note,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted
    `);

    mergeCollection('savings_transactions', payload.savingsTransactions, (t) => {
      upsertTx.run(
        String(t.id),
        String(t.goalId || ''),
        Number(t.amount || 0),
        String(t.type || 'deposit'),
        String(t.note || ''),
        String(t.createdAt || t.updatedAt),
        String(t.updatedAt),
        t.deleted ? 1 : 0,
      );
    });

    const upsertDebt = db.prepare(`
      INSERT INTO debts (id, person_name, direction, amount, paid_amount, note, due_date, settled, created_at, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        person_name = excluded.person_name,
        direction = excluded.direction,
        amount = excluded.amount,
        paid_amount = excluded.paid_amount,
        note = excluded.note,
        due_date = excluded.due_date,
        settled = excluded.settled,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted
    `);

    mergeCollection('debts', payload.debts, (d) => {
      upsertDebt.run(
        String(d.id),
        String(d.personName || 'Anonim'),
        String(d.direction || 'owed_to_me'),
        Number(d.amount || 0),
        Number(d.paidAmount || 0),
        String(d.note || ''),
        d.dueDate ? String(d.dueDate) : null,
        d.settled ? 1 : 0,
        String(d.createdAt || d.updatedAt),
        String(d.updatedAt),
        d.deleted ? 1 : 0,
      );
    });

    const upsertNote = db.prepare(`
      INSERT INTO whiteboard_notes (id, title, canvas_json, background_style, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        canvas_json = excluded.canvas_json,
        background_style = excluded.background_style,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted
    `);

    mergeCollection('whiteboard_notes', payload.whiteboardNotes, (n) => {
      upsertNote.run(
        String(n.id),
        String(n.title || 'Catatan'),
        String(n.canvasJson || '{"strokes":[],"texts":[]}'),
        String(n.backgroundStyle || 'aurora'),
        String(n.updatedAt),
        n.deleted ? 1 : 0,
      );
    });

    const upsertReminder = db.prepare(`
      INSERT INTO reminders (id, title, note, kind, due_at, repeat_rule, priority, completed, sound_enabled, created_at, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        note = excluded.note,
        kind = excluded.kind,
        due_at = excluded.due_at,
        repeat_rule = excluded.repeat_rule,
        priority = excluded.priority,
        completed = excluded.completed,
        sound_enabled = excluded.sound_enabled,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted
    `);

    mergeCollection('reminders', payload.reminders, (r) => {
      upsertReminder.run(
        String(r.id),
        String(r.title || 'Tugas'),
        String(r.note || ''),
        String(r.kind || 'todo'),
        r.dueAt ? String(r.dueAt) : null,
        String(r.repeatRule || 'none'),
        String(r.priority || 'normal'),
        r.completed ? 1 : 0,
        r.soundEnabled === false ? 0 : 1,
        String(r.createdAt || r.updatedAt),
        String(r.updatedAt),
        r.deleted ? 1 : 0,
      );
    });

    if (payload.preferences && typeof payload.preferences === 'object') {
      const upsertPref = db.prepare(`
        INSERT INTO app_preferences (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `);
      const now = new Date().toISOString();
      for (const [k, v] of Object.entries(payload.preferences)) {
        upsertPref.run(String(k), String(v), now);
      }
    }

    // Return merged snapshot
    const goals = db.prepare('SELECT * FROM savings_goals ORDER BY updated_at DESC').all();
    const transactions = db.prepare('SELECT * FROM savings_transactions ORDER BY created_at DESC').all();
    const debts = db.prepare('SELECT * FROM debts ORDER BY updated_at DESC').all();
    const notes = db.prepare('SELECT * FROM whiteboard_notes ORDER BY updated_at DESC').all();
    const reminders = db.prepare('SELECT * FROM reminders ORDER BY updated_at DESC').all();
    const prefs = db.prepare('SELECT * FROM app_preferences').all();

    return res.json({
      success: true,
      serverTime: new Date().toISOString(),
      data: {
        savingsGoals: goals.map((g) => ({
          id: g.id,
          title: g.title,
          category: g.category,
          targetAmount: g.target_amount,
          currentAmount: g.current_amount,
          icon: g.icon,
          colorHex: g.color_hex,
          completed: Boolean(g.completed),
          completedAt: g.completed_at || null,
          completionNote: g.completion_note || '',
          updatedAt: g.updated_at,
          deleted: Boolean(g.deleted),
        })),
        savingsTransactions: transactions.map((t) => ({
          id: t.id,
          goalId: t.goal_id,
          amount: t.amount,
          type: t.type,
          note: t.note,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
          deleted: Boolean(t.deleted),
        })),
        debts: debts.map((d) => ({
          id: d.id,
          personName: d.person_name,
          direction: d.direction,
          amount: d.amount,
          paidAmount: d.paid_amount,
          note: d.note,
          dueDate: d.due_date,
          settled: Boolean(d.settled),
          createdAt: d.created_at,
          updatedAt: d.updated_at,
          deleted: Boolean(d.deleted),
        })),
        whiteboardNotes: notes.map((n) => ({
          id: n.id,
          title: n.title,
          canvasJson: n.canvas_json,
          backgroundStyle: n.background_style,
          updatedAt: n.updated_at,
          deleted: Boolean(n.deleted),
        })),
        reminders: reminders.map((r) => ({
          id: r.id,
          title: r.title,
          note: r.note || '',
          kind: r.kind || 'todo',
          dueAt: r.due_at || null,
          repeatRule: r.repeat_rule || 'none',
          priority: r.priority || 'normal',
          completed: Boolean(r.completed),
          soundEnabled: Boolean(r.sound_enabled),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          deleted: Boolean(r.deleted),
        })),
        preferences: prefs.reduce((acc, row) => {
          acc[row.key] = row.value;
          return acc;
        }, {}),
      },
    });
  } catch (err) {
    console.error('[ehaikal] Sync POST error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
