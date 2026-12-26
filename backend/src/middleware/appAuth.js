/**
 * Optional personal sync key guard for E-Haikal's! mobile app endpoints.
 * Set APP_SYNC_KEY in backend/.env on production to restrict personal sync routes.
 */
function requireAppKey(req, res, next) {
  const configuredKey = (process.env.APP_SYNC_KEY || '').trim();
  if (!configuredKey) {
    return next();
  }

  const provided =
    req.get('X-App-Key') ||
    (req.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();

  if (!provided || provided !== configuredKey) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: invalid or missing X-App-Key.',
    });
  }
  return next();
}

module.exports = { requireAppKey };
