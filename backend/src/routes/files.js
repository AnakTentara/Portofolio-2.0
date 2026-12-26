const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../db/database');

// Root directories
const DOWNLOADS_ROOT = path.resolve(__dirname, '../../../downloads');
const IMAGES_ROOT = path.resolve(DOWNLOADS_ROOT, 'images');

const MIME_MAP = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// Lightweight in-memory directory cache (avoids sync disk traversal per request)
const CACHE_TTL_MS = 15_000;
let cachedListing = null;
let cachedAt = 0;

function isSafeInside(baseDir, candidate) {
  const rel = path.relative(baseDir, candidate);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/**
 * Recursively scan a directory and return a structured array.
 */
function scanDirectory(dirPath, relBase = '', skipNames = new Set()) {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const folders = [];
  const files = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || skipNames.has(entry.name)) continue;
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    const absPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      const items = scanDirectory(absPath, relPath);
      folders.push({
        name: entry.name,
        type: 'folder',
        path: relPath,
        items,
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(absPath);
      const ext = path.extname(entry.name).replace('.', '').toLowerCase();
      files.push({
        name: entry.name,
        type: 'file',
        path: relPath,
        size: stat.size,
        extension: ext,
        mtimeMs: Math.round(stat.mtimeMs),
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...files];
}

/**
 * Build unified listing:
 *  - Root files/folders directly inside downloads/ (e.g. "CV - Haikal Mabrur.pdf")
 *  - Contents of downloads/images/ kept at root level so existing paths & download_stats remain intact
 */
function buildDownloadsListing(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedListing && now - cachedAt < CACHE_TTL_MS) {
    return cachedListing;
  }

  const topLevel = scanDirectory(DOWNLOADS_ROOT, '', new Set(['images']));
  const imageItems = fs.existsSync(IMAGES_ROOT) ? scanDirectory(IMAGES_ROOT, '') : [];

  const rootFolders = [];
  const rootFiles = [];
  for (const item of [...topLevel, ...imageItems]) {
    if (item.type === 'folder') rootFolders.push(item);
    else rootFiles.push(item);
  }

  // Keep CV PDFs featured first, then sort alphabetically
  rootFiles.sort((a, b) => {
    const aCv = /\bcv\b/i.test(a.name) && a.extension === 'pdf';
    const bCv = /\bcv\b/i.test(b.name) && b.extension === 'pdf';
    if (aCv && !bCv) return -1;
    if (!aCv && bCv) return 1;
    return a.name.localeCompare(b.name);
  });
  rootFolders.sort((a, b) => a.name.localeCompare(b.name));

  cachedListing = [...rootFolders, ...rootFiles];
  cachedAt = now;
  return cachedListing;
}

/**
 * Safely resolve a requested relative path against IMAGES_ROOT first (preserving legacy paths),
 * then DOWNLOADS_ROOT (exposing root assets like "CV - Haikal Mabrur.pdf").
 */
function resolveRequestedFile(rawPath) {
  const normalized = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('\0')) return { status: 400, message: 'Invalid path.' };

  const inImages = path.resolve(IMAGES_ROOT, normalized);
  if (isSafeInside(IMAGES_ROOT, inImages) && fs.existsSync(inImages)) {
    const stat = fs.statSync(inImages);
    if (stat.isFile()) return { absFilePath: inImages, stat, canonicalPath: normalized };
  }

  const inDownloads = path.resolve(DOWNLOADS_ROOT, normalized);
  if (isSafeInside(DOWNLOADS_ROOT, inDownloads) && fs.existsSync(inDownloads)) {
    const stat = fs.statSync(inDownloads);
    if (stat.isFile()) return { absFilePath: inDownloads, stat, canonicalPath: normalized };
  }

  if (!isSafeInside(DOWNLOADS_ROOT, inDownloads) && !isSafeInside(IMAGES_ROOT, inImages)) {
    return { status: 403, message: 'Forbidden path.' };
  }
  return { status: 404, message: 'File not found.' };
}

function sendFileStream(req, res, absFilePath, stat, { inline = false } = {}) {
  const fileName = path.basename(absFilePath);
  const ext = path.extname(fileName).toLowerCase();
  const mime = MIME_MAP[ext] || 'application/octet-stream';
  const etag = `W/"${stat.size}-${Math.round(stat.mtimeMs)}"`;

  res.setHeader('Content-Type', mime);
  res.setHeader('ETag', etag);
  res.setHeader('Last-Modified', stat.mtime.toUTCString());

  if (inline) {
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
  } else {
    res.setHeader('Cache-Control', 'no-store');
  }

  const dispositionType = inline ? 'inline' : 'attachment';
  const asciiFallback = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
  res.setHeader(
    'Content-Disposition',
    `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
  );
  res.setHeader('Content-Length', stat.size);

  const stream = fs.createReadStream(absFilePath);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).end();
  });
  return stream.pipe(res);
}

// ─── GET /api/files ───────────────────────────────────────────────────────────
router.get('/', (req, res) => {
  try {
    if (!fs.existsSync(DOWNLOADS_ROOT)) {
      return res.status(404).json({
        success: false,
        message: `Downloads directory not found: ${DOWNLOADS_ROOT}`,
      });
    }

    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const data = buildDownloadsListing(forceRefresh);
    res.setHeader('Cache-Control', 'public, max-age=15');
    return res.json({ success: true, data });
  } catch (err) {
    console.error('[files] Error scanning directory:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/files/preview/:filePath(*) ──────────────────────────────────────
// Inline cached preview (thumbnails, PDF viewer, lightbox) — does NOT inflate download_stats!
router.get('/preview/:filePath(*)', (req, res) => {
  try {
    const resolved = resolveRequestedFile(req.params.filePath);
    if (!resolved.absFilePath) {
      return res.status(resolved.status).json({ success: false, message: resolved.message });
    }
    return sendFileStream(req, res, resolved.absFilePath, resolved.stat, { inline: true });
  } catch (err) {
    console.error('[files] Preview error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/files/download/:filePath(*) ────────────────────────────────────
router.get('/download/:filePath(*)', (req, res) => {
  try {
    const resolved = resolveRequestedFile(req.params.filePath);
    if (!resolved.absFilePath) {
      return res.status(resolved.status).json({ success: false, message: resolved.message });
    }

    const isInline = req.query.inline === '1' || req.query.inline === 'true';
    if (!isInline) {
      const fileName = path.basename(resolved.canonicalPath);
      const category = resolved.canonicalPath.includes('/')
        ? resolved.canonicalPath.split('/')[0]
        : 'root';

      db.prepare(`
        INSERT INTO download_stats (file_path, file_name, category, download_count, last_downloaded)
        VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)
        ON CONFLICT(file_path) DO UPDATE SET
          download_count  = download_count + 1,
          last_downloaded = CURRENT_TIMESTAMP
      `).run(resolved.canonicalPath, fileName, category);
    }

    return sendFileStream(req, res, resolved.absFilePath, resolved.stat, { inline: isInline });
  } catch (err) {
    console.error('[files] Download error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
