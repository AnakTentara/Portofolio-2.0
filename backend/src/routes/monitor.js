const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../db/database');

const SITE_URL = process.env.MONITOR_SITE_URL || 'https://haikaldev.my.id';
let lastProbeAt = 0;

async function probeWebsiteIfDue() {
  const now = Date.now();
  if (now - lastProbeAt < 55 * 1000) return;
  lastProbeAt = now;

  const started = Date.now();
  let statusCode = 0;
  let isUp = 0;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(SITE_URL, {
      method: 'HEAD',
      signal: controller.signal,
      headers: { 'User-Agent': 'HaikalDev-Monitor/1.0' },
    });
    clearTimeout(timer);
    statusCode = resp.status;
    isUp = resp.ok ? 1 : 0;
  } catch (_err) {
    statusCode = 0;
    isUp = 0;
  }
  const latencyMs = Date.now() - started;

  db.prepare(`
    INSERT INTO uptime_checks (target_url, status_code, latency_ms, is_up, checked_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(SITE_URL, statusCode, latencyMs, isUp, new Date().toISOString());

  // Retain last 2000 checks
  db.prepare(`
    DELETE FROM uptime_checks
    WHERE id NOT IN (SELECT id FROM uptime_checks ORDER BY id DESC LIMIT 2000)
  `).run();
}

// ─── POST /api/monitor/track ──────────────────────────────────────────────────
router.post('/track', (req, res) => {
  try {
    const { path: pagePath = '/', referrer = '', sessionId = '' } = req.body || {};
    const ua = req.get('User-Agent') || '';
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const visitorHash = crypto
      .createHash('sha256')
      .update(`${ip}|${ua}|${sessionId}`.slice(0, 200))
      .digest('hex')
      .slice(0, 16);

    db.prepare(`
      INSERT INTO site_traffic_events (path, visitor_hash, referrer, user_agent, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      String(pagePath).slice(0, 200),
      visitorHash,
      String(referrer).slice(0, 300),
      String(ua).slice(0, 240),
      new Date().toISOString(),
    );

    return res.json({ success: true });
  } catch (err) {
    console.error('[monitor] Track error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/monitor/status ──────────────────────────────────────────────────
router.get('/status', async (_req, res) => {
  try {
    await probeWebsiteIfDue();

    const todayPrefix = new Date().toISOString().slice(0, 10);
    const totalViewsRow = db.prepare('SELECT COUNT(*) AS count FROM site_traffic_events').get();
    const todayViewsRow = db
      .prepare('SELECT COUNT(*) AS count FROM site_traffic_events WHERE created_at LIKE ?')
      .get(`${todayPrefix}%`);
    const uniqueTodayRow = db
      .prepare('SELECT COUNT(DISTINCT visitor_hash) AS count FROM site_traffic_events WHERE created_at LIKE ?')
      .get(`${todayPrefix}%`);
    const uniqueTotalRow = db
      .prepare('SELECT COUNT(DISTINCT visitor_hash) AS count FROM site_traffic_events')
      .get();

    const dailySeries = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS views, COUNT(DISTINCT visitor_hash) AS visitors
        FROM site_traffic_events
        GROUP BY substr(created_at, 1, 10)
        ORDER BY day DESC
        LIMIT 7
      `)
      .all()
      .reverse();

    const topPages = db
      .prepare(`
        SELECT path, COUNT(*) AS views
        FROM site_traffic_events
        GROUP BY path
        ORDER BY views DESC
        LIMIT 6
      `)
      .all();

    const latestCheck = db
      .prepare('SELECT * FROM uptime_checks ORDER BY id DESC LIMIT 1')
      .get();

    const recentChecks = db
      .prepare('SELECT status_code, latency_ms, is_up, checked_at FROM uptime_checks ORDER BY id DESC LIMIT 20')
      .all()
      .reverse();

    const uptimeAgg = db
      .prepare('SELECT COUNT(*) AS total, SUM(is_up) AS up_count, AVG(latency_ms) AS avg_latency FROM uptime_checks')
      .get();

    const totalChecks = uptimeAgg?.total || 0;
    const uptimePercent = totalChecks > 0
      ? Number((((uptimeAgg.up_count || 0) / totalChecks) * 100).toFixed(2))
      : 100.0;

    const downloadTotals = db
      .prepare('SELECT COALESCE(SUM(download_count), 0) AS total_downloads FROM download_stats')
      .get();

    const mem = process.memoryUsage();

    return res.json({
      success: true,
      siteUrl: SITE_URL,
      backend: {
        status: 'online',
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
        timestamp: new Date().toISOString(),
      },
      website: {
        isUp: latestCheck ? Boolean(latestCheck.is_up) : true,
        statusCode: latestCheck?.status_code ?? 200,
        latencyMs: latestCheck?.latency_ms ?? 0,
        lastCheckedAt: latestCheck?.checked_at ?? new Date().toISOString(),
        uptimePercent,
        avgLatencyMs: Math.round(uptimeAgg?.avg_latency || 0),
        totalChecks,
        recentChecks,
      },
      traffic: {
        totalViews: totalViewsRow?.count || 0,
        todayViews: todayViewsRow?.count || 0,
        uniqueVisitorsToday: uniqueTodayRow?.count || 0,
        uniqueVisitorsTotal: uniqueTotalRow?.count || 0,
        totalDownloads: downloadTotals?.total_downloads || 0,
        dailySeries,
        topPages,
      },
    });
  } catch (err) {
    console.error('[monitor] Status error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
