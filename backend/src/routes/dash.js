const crypto = require('crypto');
const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../db/database');
const gemini = require('../services/geminiRotator');
const rustBridge = require('../services/rustBridge');
const { getCachedApkFileMeta } = require('../utils/apkMeta');

const router = express.Router();

const RELEASES_DIR = path.resolve(__dirname, '../../releases');
const LATEST_APK = path.join(RELEASES_DIR, 'E-Haikals-latest.apk');
const COOKIE_NAME = 'ehaikal_dash_token';

function getPasscode() {
  return (process.env.DASH_PASSCODE || '1420057752').trim();
}

function getTokenSecret() {
  return (
    process.env.DASH_TOKEN_SECRET ||
    crypto.createHash('sha256').update(`ehaikal-dash-secret-${getPasscode()}`).digest('hex')
  );
}

function sha256Buffer(str) {
  return crypto.createHash('sha256').update(String(str)).digest();
}

function createSignedToken() {
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'haikal',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const map = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    map[k] = decodeURIComponent(v);
  }
  return map;
}

function isDashAuthenticated(req) {
  const cookies = parseCookies(req);
  if (verifyToken(cookies[COOKIE_NAME])) return true;

  const headerPass = req.get('X-Dash-Passcode');
  if (headerPass) {
    const a = sha256Buffer(headerPass.trim());
    const b = sha256Buffer(getPasscode());
    return crypto.timingSafeEqual(a, b);
  }
  return false;
}

function requireDashAuth(req, res, next) {
  if (!isDashAuthenticated(req)) {
    return res.status(401).json({ success: false, message: 'Sandi dashboard diperlukan.' });
  }
  return next();
}

function readPrefsMap() {
  const rows = db.prepare('SELECT key, value FROM app_preferences').all();
  return rows.reduce((acc, r) => {
    acc[r.key] = r.value;
    return acc;
  }, {});
}

function setPref(key, value) {
  db.prepare(`
    INSERT INTO app_preferences (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, String(value), new Date().toISOString());
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function getApkMeta(prefs) {
  const cachedApk = getCachedApkFileMeta(LATEST_APK);
  if (!cachedApk) {
    return {
      available: false,
      fileName: 'E-Haikals-latest.apk',
      versionName: prefs.apk_version_name || '1.0.0',
      versionCode: Number(prefs.apk_version_code || 2),
      sizeBytes: 0,
      sha256: '',
      updatedAt: null,
    };
  }
  return {
    available: true,
    fileName: `E-Haikals-v${prefs.apk_version_name || '1.0.0'}.apk`,
    versionName: prefs.apk_version_name || '1.0.0',
    versionCode: Number(prefs.apk_version_code || 5),
    releaseNotes: prefs.apk_release_notes || '',
    sizeBytes: cachedApk.sizeBytes,
    sha256: cachedApk.sha256,
    updatedAt: cachedApk.updatedAt,
  };
}

// ─── Auth Routes ──────────────────────────────────────────────────────────────
router.get('/session', (req, res) => {
  res.json({ success: true, authenticated: isDashAuthenticated(req) });
});

router.post('/login', (req, res) => {
  const passcode = String(req.body?.passcode || '').trim();
  const a = sha256Buffer(passcode);
  const b = sha256Buffer(getPasscode());

  if (!passcode || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ success: false, message: 'Sandi salah.' });
  }

  const token = createSignedToken();
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  return res.json({ success: true });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  return res.json({ success: true });
});

// ─── AI-Haikaru Gateway Bridge ────────────────────────────────────────────────
router.get('/haikaru/status', requireDashAuth, async (_req, res) => {
  const base = String(process.env.AI_HAIKARU_API_BASE || 'http://127.0.0.1:25538').replace(/\/$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const upstream = await fetch(`${base}/api/status`, { signal: controller.signal });
    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.ok ? 200 : 502).json({
      success: upstream.ok,
      connected: data.status === 'ready' || data.status === 'authenticated',
      source: base,
      status: data.status || 'offline',
      pairingVisible: data.status === 'qr' || data.status === 'pairing',
      pairingCode: data.status === 'qr' || data.status === 'pairing' ? (data.pairingCode || '') : '',
      pairingNumber: data.status === 'qr' || data.status === 'pairing' ? (data.pairingNumber || '') : '',
      message: upstream.ok ? '' : 'Gateway Haikaru tidak merespons.',
    });
  } catch (err) {
    return res.status(502).json({ success: false, connected: false, source: base, status: 'offline', message: err.message });
  } finally {
    clearTimeout(timer);
  }
});

router.post('/haikaru/pairing-code', requireDashAuth, async (req, res) => {
  const base = String(process.env.AI_HAIKARU_API_BASE || 'http://127.0.0.1:25538').replace(/\/$/, '');
  const number = String(req.body?.number || '').replace(/\D/g, '');
  if (!number) return res.status(400).json({ success: false, message: 'Nomor WhatsApp wajib diisi.' });
  try {
    const upstream = await fetch(`${base}/api/pairing-code?number=${encodeURIComponent(number)}`);
    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.ok ? 200 : 502).json(data);
  } catch (err) {
    return res.status(502).json({ success: false, message: err.message });
  }
});

// ─── Overview ─────────────────────────────────────────────────────────────────
router.get('/overview', requireDashAuth, (_req, res) => {
  try {
    const prefs = readPrefsMap();
    const socialRows = db.prepare('SELECT * FROM social_stats_cache').all();
    const goals = db.prepare('SELECT * FROM savings_goals WHERE deleted = 0 ORDER BY updated_at DESC').all();
    const debts = db.prepare('SELECT * FROM debts WHERE deleted = 0 ORDER BY settled ASC, updated_at DESC').all();
    const notes = db.prepare('SELECT id, title, background_style, updated_at FROM whiteboard_notes WHERE deleted = 0 ORDER BY updated_at DESC').all();
    const totalViews = db.prepare('SELECT COUNT(*) AS count FROM site_traffic_events').get()?.count || 0;
    const latestCheck = db.prepare('SELECT * FROM uptime_checks ORDER BY id DESC LIMIT 1').get();

    return res.json({
      success: true,
      data: {
        config: {
          weatherCity: prefs.weather_city || 'Muara Enim',
          weatherLat: Number(prefs.weather_lat || -3.6667),
          weatherLon: Number(prefs.weather_lon || 103.7500),
          socialTiktok: prefs.social_tiktok || '@shakaru25',
          socialInstagram: prefs.social_instagram || '@haikal_mabrur',
          socialYoutube: prefs.social_youtube || '@AnakTentaraIDN',
          spotifyClientId: prefs.spotify_client_id || '',
          favoriteApps: parseJsonSafe(prefs.favorite_apps, []),
          newsCategories: parseJsonSafe(prefs.news_categories, []),
          appThemeDark: prefs.app_theme_dark === 'true',
        },
        deviceAppsCatalog: parseJsonSafe(prefs.device_apps_catalog, []),
        social: socialRows,
        goals,
        debts,
        notes,
        monitor: {
          totalViews,
          isUp: latestCheck ? Boolean(latestCheck.is_up) : true,
          latencyMs: latestCheck?.latency_ms || 0,
          statusCode: latestCheck?.status_code || 200,
        },
        apk: getApkMeta(prefs),
      },
    });
  } catch (err) {
    console.error('[dash] Overview error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Save Remote Config ───────────────────────────────────────────────────────
router.post('/config', requireDashAuth, async (req, res) => {
  try {
    const body = req.body || {};

    if (typeof body.weatherCity === 'string' && body.weatherCity.trim()) {
      const city = body.weatherCity.trim();
      setPref('weather_city', city);

      if (body.autoGeocode) {
        try {
          const geoRes = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=id`,
          );
          if (geoRes.ok) {
            const geo = await geoRes.json();
            const first = geo?.results?.[0];
            if (first) {
              setPref('weather_city', first.name);
              setPref('weather_lat', first.latitude);
              setPref('weather_lon', first.longitude);
            }
          }
        } catch {
          // Keep manual coords if geocode fails
        }
      }
    }

    if (body.weatherLat !== undefined && !Number.isNaN(Number(body.weatherLat))) {
      setPref('weather_lat', Number(body.weatherLat));
    }
    if (body.weatherLon !== undefined && !Number.isNaN(Number(body.weatherLon))) {
      setPref('weather_lon', Number(body.weatherLon));
    }
    if (typeof body.spotifyClientId === 'string') {
      setPref('spotify_client_id', body.spotifyClientId.trim());
    }
    if (Array.isArray(body.favoriteApps)) {
      setPref(
        'favorite_apps',
        JSON.stringify(body.favoriteApps.map((s) => String(s).trim()).filter(Boolean)),
      );
    }
    if (Array.isArray(body.newsCategories)) {
      setPref(
        'news_categories',
        JSON.stringify(body.newsCategories.map((s) => String(s).trim()).filter(Boolean)),
      );
    }
    if (typeof body.appThemeDark === 'boolean') {
      setPref('app_theme_dark', String(body.appThemeDark));
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('[dash] Config save error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Save Social Handles & Manual Counts ──────────────────────────────────────
router.post('/social', requireDashAuth, (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const now = new Date().toISOString();

    for (const item of items) {
      const platform = item?.platform;
      if (!['tiktok', 'instagram', 'youtube'].includes(platform)) continue;
      let handle = String(item.handle || '').trim();
      if (handle && !handle.startsWith('@')) handle = `@${handle}`;
      const followers = Math.max(0, Number(item.followers || 0));

      setPref(`social_${platform}`, handle);
      db.prepare(`
        INSERT INTO social_stats_cache (platform, handle, followers, following, extra_label, source, updated_at)
        VALUES (?, ?, ?, 0, ?, ?, ?)
        ON CONFLICT(platform) DO UPDATE SET
          handle = excluded.handle,
          followers = excluded.followers,
          source = excluded.source,
          updated_at = excluded.updated_at
      `).run(
        platform,
        handle,
        followers,
        platform === 'youtube' ? 'Subscribers' : 'Followers',
        followers > 0 ? 'manual' : 'unverified',
        now,
      );
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('[dash] Social save error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Manage Savings / Debts from Web Dash ─────────────────────────────────────
router.post('/finance/goal', requireDashAuth, (req, res) => {
  const { title, category = 'General', targetAmount = 0, currentAmount = 0 } = req.body || {};
  if (!title || Number(targetAmount) <= 0) {
    return res.status(400).json({ success: false, message: 'Title dan target wajib diisi.' });
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO savings_goals (id, title, category, target_amount, current_amount, icon, color_hex, updated_at, deleted)
    VALUES (?, ?, ?, ?, ?, 'wallet', '#3B82F6', ?, 0)
  `).run(id, String(title).trim(), String(category).trim(), Number(targetAmount), Number(currentAmount), now);
  return res.json({ success: true, id });
});

router.delete('/finance/goal/:id', requireDashAuth, (req, res) => {
  db.prepare('UPDATE savings_goals SET deleted = 1, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);
  return res.json({ success: true });
});

router.post('/finance/debt', requireDashAuth, (req, res) => {
  const { personName, direction = 'owed_to_me', amount = 0, note = '', dueDate = null } = req.body || {};
  if (!personName || Number(amount) <= 0) {
    return res.status(400).json({ success: false, message: 'Nama dan nominal wajib diisi.' });
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO debts (id, person_name, direction, amount, paid_amount, note, due_date, settled, created_at, updated_at, deleted)
    VALUES (?, ?, ?, ?, 0, ?, ?, 0, ?, ?, 0)
  `).run(
    id,
    String(personName).trim(),
    direction === 'i_owe' ? 'i_owe' : 'owed_to_me',
    Number(amount),
    String(note || ''),
    dueDate || null,
    now,
    now,
  );
  return res.json({ success: true, id });
});

router.delete('/finance/debt/:id', requireDashAuth, (req, res) => {
  db.prepare('UPDATE debts SET deleted = 1, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);
  return res.json({ success: true });
});

// ─── Gemini Helium API-Rotator Pool Management ────────────────────────────────
router.get('/ai-keys', requireDashAuth, async (_req, res) => {
  try {
    const rust = await rustBridge.health();
    return res.json({
      success: true,
      rustEngine: rust,
      data: gemini.getPoolOverview(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/ai-keys', requireDashAuth, async (req, res) => {
  try {
    const { label, apiKey, modelName, rpmLimit, tpmLimit, rpdLimit } = req.body || {};
    const id = gemini.addApiKey({ label, apiKey, modelName, rpmLimit, tpmLimit, rpdLimit });
    await gemini.syncPoolToRust();
    return res.json({ success: true, id, data: gemini.getPoolOverview() });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/ai-keys/bulk', requireDashAuth, async (req, res) => {
  try {
    const raw = String(req.body?.keysText || '');
    const prefix = String(req.body?.labelPrefix || 'Helium Key').trim();
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 16);
    if (!lines.length) {
      return res.status(400).json({ success: false, message: 'Tidak ada API key valid yang ditemukan.' });
    }
    const existingCount = db.prepare('SELECT COUNT(*) AS c FROM ai_api_keys').get()?.c || 0;
    const ids = [];
    for (let i = 0; i < lines.length; i++) {
      ids.push(
        gemini.addApiKey({
          label: `${prefix} #${existingCount + i + 1}`,
          apiKey: lines[i],
        }),
      );
    }
    await gemini.syncPoolToRust();
    return res.json({ success: true, added: ids.length, data: gemini.getPoolOverview() });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.patch('/ai-keys/:id', requireDashAuth, async (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM ai_api_keys WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Key tidak ditemukan.' });
    const b = req.body || {};
    const enabled = b.enabled !== undefined ? (b.enabled ? 1 : 0) : row.enabled;
    const status = enabled ? (row.status === 'DISABLED' ? 'ACTIVE' : b.resetError ? 'ACTIVE' : row.status) : 'DISABLED';
    db.prepare(`
      UPDATE ai_api_keys SET
        label = ?, enabled = ?, status = ?, cooldown_until = ?, last_error = ?
      WHERE id = ?
    `).run(
      String(b.label ?? row.label).trim().slice(0, 60),
      enabled,
      status,
      b.resetError ? 0 : row.cooldown_until,
      b.resetError ? '' : row.last_error,
      req.params.id,
    );
    await gemini.syncPoolToRust();
    return res.json({ success: true, data: gemini.getPoolOverview() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/ai-keys/:id', requireDashAuth, async (req, res) => {
  db.prepare('DELETE FROM ai_key_usage_windows WHERE key_id = ?').run(req.params.id);
  db.prepare('DELETE FROM ai_api_keys WHERE id = ?').run(req.params.id);
  await gemini.syncPoolToRust();
  return res.json({ success: true, data: gemini.getPoolOverview() });
});

router.post('/ai-keys/:id/test', requireDashAuth, async (req, res) => {
  try {
    const ping = await gemini.callGemini({
      taskType: 'key_ping',
      preferredKeyId: req.params.id,
      maxRetries: 1,
      timeoutMs: 20000,
      body: {
        contents: [{ role: 'user', parts: [{ text: 'Balas hanya: OK' }] }],
        generationConfig: { maxOutputTokens: 8, temperature: 0 },
      },
    });
    return res.json({
      success: true,
      reply: gemini.extractTextFromGemini(ping.data),
      latencyMs: ping.latencyMs,
      usage: ping.usage,
      data: gemini.getPoolOverview(),
    });
  } catch (err) {
    return res.status(502).json({ success: false, message: err.message, data: gemini.getPoolOverview() });
  }
});

// ─── Download Published APK ───────────────────────────────────────────────────
router.get('/apk/download', requireDashAuth, (_req, res) => {
  if (!fs.existsSync(LATEST_APK)) {
    return res.status(404).json({ success: false, message: 'File APK belum dipublish.' });
  }
  const prefs = readPrefsMap();
  const version = prefs.apk_version_name || '1.0.0';
  const fileName = `E-Haikals-v${version}.apk`;
  const st = fs.statSync(LATEST_APK);

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('Content-Length', st.size);
  return fs.createReadStream(LATEST_APK).pipe(res);
});

module.exports = router;
