const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { requireAppKey } = require('../middleware/appAuth');

function normalizeHandle(raw, fallback) {
  const clean = String(raw || fallback || '').trim();
  if (!clean) return fallback;
  return clean.startsWith('@') ? clean : `@${clean}`;
}

function parseCompactCount(str) {
  if (!str) return null;
  const normalized = String(str).replace(/,/g, '').trim().toUpperCase();
  const match = normalized.match(/^([\d.]+)\s*([KMB])?$/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return null;
  const mult = match[2] === 'K' ? 1e3 : match[2] === 'M' ? 1e6 : match[2] === 'B' ? 1e9 : 1;
  return Math.round(num * mult);
}

async function fetchTextWithTimeout(url, extraHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
        ...extraHeaders,
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupYouTube(handle) {
  const clean = handle.replace(/^@/, '');
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (apiKey) {
    try {
      const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(clean)}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const stats = data?.items?.[0]?.statistics;
        if (stats?.subscriberCount) {
          return { followers: Number(stats.subscriberCount), source: 'youtube_api' };
        }
      }
    } catch {
      // Fall through to public lookup
    }
  }

  const html = await fetchTextWithTimeout(`https://www.youtube.com/@${encodeURIComponent(clean)}`);
  if (html) {
    const m =
      html.match(/"content":"([\d.,]+\s*[KMB]?)\s+subscribers?"/i) ||
      html.match(/"accessibilityLabel":"([\d.,]+\s*[KMB]?)\s+subscribers?"/i) ||
      html.match(/"subscriberCountText":\{"accessibility":\{"accessibilityData":\{"label":"([\d.,]+\s*[KMB]?)\s+subscribers?"/i) ||
      html.match(/([\d.,]+\s*[KMB]?)\s+subscribers?/i);
    if (m) {
      const parsed = parseCompactCount(m[1]);
      if (parsed !== null) return { followers: parsed, source: 'public_lookup' };
    }
  }
  return null;
}

async function lookupTikTok(handle) {
  const clean = handle.replace(/^@/, '');
  const html = await fetchTextWithTimeout(`https://www.tiktok.com/@${encodeURIComponent(clean)}`);
  if (html) {
    const m = html.match(/"followerCount":(\d+)/);
    if (m) {
      return { followers: Number(m[1]), source: 'public_lookup' };
    }
  }
  return null;
}

async function lookupInstagram(handle) {
  const clean = handle.replace(/^@/, '');
  const apiText = await fetchTextWithTimeout(
    `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(clean)}`,
    { 'x-ig-app-id': '936619743392459', Accept: 'application/json' },
  );
  if (apiText) {
    try {
      const parsed = JSON.parse(apiText);
      const count = parsed?.data?.user?.edge_followed_by?.count;
      if (typeof count === 'number') {
        return { followers: count, source: 'public_lookup' };
      }
    } catch {
      // Ignore JSON error and fallback to HTML
    }
  }

  const html = await fetchTextWithTimeout(`https://www.instagram.com/${encodeURIComponent(clean)}/`);
  if (html) {
    const m =
      html.match(/content="([\d.,]+\s*[KMB]?)\s+Followers/i) ||
      html.match(/"edge_followed_by":\{"count":(\d+)\}/);
    if (m) {
      const parsed = parseCompactCount(m[1]);
      if (parsed !== null) return { followers: parsed, source: 'public_lookup' };
    }
  }
  return null;
}

// ─── GET /api/social/stats ────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const handles = {
      tiktok: normalizeHandle(req.query.tiktok, '@shakaru25'),
      instagram: normalizeHandle(req.query.instagram, '@haikal_mabrur'),
      youtube: normalizeHandle(req.query.youtube, '@AnakTentaraIDN'),
    };
    const forceRefresh = req.query.refresh === '1';

    const cachedRows = db.prepare('SELECT * FROM social_stats_cache').all();
    const cacheByPlatform = Object.fromEntries(cachedRows.map((r) => [r.platform, r]));

    const upsert = db.prepare(`
      INSERT INTO social_stats_cache (platform, handle, followers, following, extra_label, source, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(platform) DO UPDATE SET
        handle = excluded.handle,
        followers = excluded.followers,
        source = excluded.source,
        updated_at = excluded.updated_at
    `);

    const lookups = {
      tiktok: lookupTikTok,
      instagram: lookupInstagram,
      youtube: lookupYouTube,
    };

    const results = {};
    await Promise.all(['tiktok', 'instagram', 'youtube'].map(async (platform) => {
      const cached = cacheByPlatform[platform];
      const handle = handles[platform];
      const ageMs = cached ? Date.now() - Date.parse(cached.updated_at || 0) : Infinity;
      // Safe cooldown 10 menit untuk upstream scraper agar tidak kena rate-limit IP;
      // app tetap polling ke backend tiap 60 detik untuk cek status online/offline + override /dash.
      const stale = forceRefresh || !cached || cached.handle !== handle || ageMs > 10 * 60 * 1000;

      let followers = cached?.followers || 0;
      let source = cached?.source || 'cached';
      let updatedAt = cached?.updated_at || new Date().toISOString();

      if (stale) {
        const live = await lookups[platform](handle);
        if (live && typeof live.followers === 'number') {
          followers = live.followers;
          source = live.source;
          updatedAt = new Date().toISOString();
          upsert.run(
            platform,
            handle,
            followers,
            cached?.following || 0,
            platform === 'youtube' ? 'Subscribers' : 'Followers',
            source,
            updatedAt,
          );
        }
      }

      results[platform] = {
        platform,
        handle,
        followers,
        label: platform === 'youtube' ? 'Subscribers' : 'Followers',
        source,
        updatedAt,
      };
    }));

    return res.json({
      success: true,
      connectivity: 'online',
      serverTime: new Date().toISOString(),
      data: results,
    });
  } catch (err) {
    console.error('[social] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/social/override ────────────────────────────────────────────────
router.post('/override', requireAppKey, (req, res) => {
  try {
    const { platform, handle, followers } = req.body || {};
    if (!['tiktok', 'instagram', 'youtube'].includes(platform)) {
      return res.status(400).json({ success: false, message: 'Invalid platform.' });
    }
    const cleanHandle = normalizeHandle(handle, '');
    const count = Math.max(0, Number(followers || 0));
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO social_stats_cache (platform, handle, followers, following, extra_label, source, updated_at)
      VALUES (?, ?, ?, 0, ?, 'manual', ?)
      ON CONFLICT(platform) DO UPDATE SET
        handle = COALESCE(NULLIF(excluded.handle, ''), social_stats_cache.handle),
        followers = excluded.followers,
        source = 'manual',
        updated_at = excluded.updated_at
    `).run(platform, cleanHandle, count, platform === 'youtube' ? 'Subscribers' : 'Followers', now);

    const row = db.prepare('SELECT * FROM social_stats_cache WHERE platform = ?').get(platform);
    return res.json({ success: true, data: row });
  } catch (err) {
    console.error('[social] Override error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
