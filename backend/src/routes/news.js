const express = require('express');
const db = require('../db/database');
const router = express.Router();

const FEED_SOURCES = [
  {
    category: 'Teknologi & AI',
    source: 'The Verge',
    url: 'https://www.theverge.com/rss/index.xml',
  },
  {
    category: 'Coding & Dev',
    source: 'DEV Community',
    url: 'https://dev.to/feed',
  },
  {
    category: 'Finansial',
    source: 'CNBC Indonesia Market',
    url: 'https://www.cnbcindonesia.com/market/rss',
  },
  {
    category: 'Berita Indonesia',
    source: 'Antara News',
    url: 'https://www.antaranews.com/rss/terkini.xml',
  },
];

function getWibDateString() {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function loadTodayNewsCache(editionDate) {
  try {
    const row = db
      .prepare('SELECT edition_date, payload_json, fetched_at FROM news_cache WHERE edition_date = ?')
      .get(editionDate);
    if (!row) return null;
    const items = JSON.parse(row.payload_json || '[]');
    return { editionDate: row.edition_date, fetchedAt: row.fetched_at, items };
  } catch {
    return null;
  }
}

function saveNewsCache(editionDate, items) {
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO news_cache (edition_date, payload_json, fetched_at)
    VALUES (?, ?, ?)
    ON CONFLICT(edition_date) DO UPDATE SET
      payload_json = excluded.payload_json,
      fetched_at = excluded.fetched_at
  `).run(editionDate, JSON.stringify(items), nowIso);
  cachedNews = { editionDate, updatedAt: Date.now(), fetchedAt: nowIso, items };
}

let cachedNews = { editionDate: '', updatedAt: 0, fetchedAt: '', items: [] };

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeEntities(m[1]) : '';
}

function extractLink(block) {
  const direct = extractTag(block, 'link');
  if (direct && direct.startsWith('http')) return direct;
  const atomMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
  return atomMatch ? atomMatch[1] : '';
}

function parseRssItems(xml, feedMeta) {
  const items = [];
  const itemMatches = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];

  for (const block of itemMatches.slice(0, 6)) {
    const title = extractTag(block, 'title');
    const link = extractLink(block);
    const summary =
      extractTag(block, 'description') ||
      extractTag(block, 'summary') ||
      extractTag(block, 'content');
    const publishedAt =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'published') ||
      extractTag(block, 'updated') ||
      new Date().toISOString();

    if (title && link) {
      items.push({
        title,
        summary: summary.slice(0, 180),
        link,
        source: feedMeta.source,
        category: feedMeta.category,
        publishedAt,
      });
    }
  }
  return items;
}

async function fetchAllFeeds() {
  const settled = await Promise.allSettled(
    FEED_SOURCES.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(feed.url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'HaikalDev-NewsReader/1.0' },
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRssItems(xml, feed);
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  const combined = [];
  for (const result of settled) {
    if (result.status === 'fulfilled' && Array.isArray(result.value)) {
      combined.push(...result.value);
    }
  }

  // Interleave categories nicely and sort roughly by date
  combined.sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  return combined;
}

// Jadwal refresh otomatis berita setiap 00:00 WIB (Asia/Jakarta)
function scheduleMidnightWibRefresh() {
  const nowMs = Date.now();
  const wibMs = nowMs + 7 * 60 * 60 * 1000;
  const wibDate = new Date(wibMs);
  const nextMidnightWibMs =
    Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate() + 1, 0, 0, 5) -
    7 * 60 * 60 * 1000;
  const delay = Math.max(5000, nextMidnightWibMs - nowMs);
  setTimeout(async () => {
    try {
      const edition = getWibDateString();
      const fresh = await fetchAllFeeds();
      if (fresh.length > 0) saveNewsCache(edition, fresh);
      console.log(`[news] Midnight WIB refresh done (${edition}, ${fresh.length} items)`);
    } catch (err) {
      console.error('[news] Midnight WIB refresh error:', err.message);
    } finally {
      scheduleMidnightWibRefresh();
    }
  }, delay).unref();
}
scheduleMidnightWibRefresh();

// ─── GET /api/news ────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const categoryFilter = String(req.query.category || '').trim();
    const force = req.query.refresh === '1';
    const editionDate = getWibDateString();

    if (cachedNews.editionDate !== editionDate || cachedNews.items.length === 0) {
      const persisted = loadTodayNewsCache(editionDate);
      if (persisted && persisted.items.length > 0) {
        cachedNews = {
          editionDate: persisted.editionDate,
          updatedAt: Date.parse(persisted.fetchedAt) || Date.now(),
          fetchedAt: persisted.fetchedAt,
          items: persisted.items,
        };
      }
    }

    if (force || cachedNews.editionDate !== editionDate || cachedNews.items.length === 0) {
      const fresh = await fetchAllFeeds();
      if (fresh.length > 0) {
        saveNewsCache(editionDate, fresh);
      }
    }

    let items = cachedNews.items;
    if (categoryFilter && categoryFilter !== 'Semua') {
      items = items.filter((item) => item.category.toLowerCase() === categoryFilter.toLowerCase());
    }

    return res.json({
      success: true,
      editionDate,
      schedule: '00:00 WIB',
      categories: ['Semua', ...FEED_SOURCES.map((f) => f.category)],
      updatedAt: cachedNews.fetchedAt || new Date(cachedNews.updatedAt || Date.now()).toISOString(),
      data: items.slice(0, 24),
    });
  } catch (err) {
    console.error('[news] Error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
