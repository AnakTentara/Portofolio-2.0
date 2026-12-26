const crypto = require('crypto');
const fs = require('fs');

const _cache = new Map();

/**
 * Returns cached APK size, SHA-256 hex, and mtime ISO string, recomputing only
 * when the file's size or mtimeMs changes. Prevents re-reading a 20 MB APK into
 * memory on every /api/ehaikal/config poll.
 */
function getCachedApkFileMeta(filePath) {
  if (!fs.existsSync(filePath)) {
    _cache.delete(filePath);
    return null;
  }
  const st = fs.statSync(filePath);
  const key = `${st.size}:${st.mtimeMs}`;
  const hit = _cache.get(filePath);
  if (hit && hit.key === key) {
    return hit.meta;
  }
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  const meta = {
    sizeBytes: st.size,
    sha256: hash.digest('hex'),
    updatedAt: st.mtime.toISOString(),
  };
  _cache.set(filePath, { key, meta });
  return meta;
}

module.exports = { getCachedApkFileMeta };
