require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');
const path    = require('path');
const fs      = require('fs');

// Initialise database (runs CREATE TABLE IF NOT EXISTS on startup)
require('./db/database');

// Route modules
const filesRouter     = require('./routes/files');
const downloadsRouter = require('./routes/downloads');
const contactRouter   = require('./routes/contact');
const ehaikalRouter   = require('./routes/ehaikal');
const monitorRouter   = require('./routes/monitor');
const socialRouter    = require('./routes/social');
const newsRouter      = require('./routes/news');
const dashRouter      = require('./routes/dash');
const relationRouter  = require('./routes/relation');
const haikaruRouter   = require('./routes/haikaru');

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── Security & Utility Middleware ────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://be.haikaldev.my.id', 'https://haikaldev.my.id'],
    },
  },
}));

app.use(cors({
  origin: [
    'https://haikaldev.my.id',
    'https://be.haikaldev.my.id',
    'http://localhost:5173',
    'http://localhost:25108',
    'http://localhost:3000',
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-App-Key', 'X-Dash-Passcode'],
  credentials: true,
}));

app.use(morgan('dev'));
app.use(express.json({ limit: '32mb' })); // ~21.3 MB base64 for 16 MB media + JSON overhead
app.use(express.urlencoded({ extended: true }));

// ─── Web Control Center (/dash) ───────────────────────────────────────────────
const dashPublicDir = path.join(__dirname, '../public/dash');
app.use('/dash', express.static(dashPublicDir));
app.get('/dash', (_req, res) => {
  res.sendFile(path.join(dashPublicDir, 'index.html'));
});

// ─── Public APK Download (/meikas_tales.apk) ────────────────────────────────
app.get('/meikas_tales.apk', (_req, res) => {
  const apkPath = path.join(__dirname, '../releases/meikas_tales.apk');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({
      success: false,
      message: 'meikas_tales.apk not found.',
    });
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  return res.download(apkPath, 'meikas_tales.apk');
});

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'HaikalDev Portfolio Backend',
  });
});

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/files',     filesRouter);
app.use('/api/downloads', downloadsRouter);
app.use('/api/contact',   contactRouter);
app.use('/api/ehaikal',   ehaikalRouter);
app.use('/api/monitor',   monitorRouter);
app.use('/api/social',    socialRouter);
app.use('/api/news',      newsRouter);
app.use('/api/dash',      dashRouter);
app.use('/api/relation',  relationRouter);
app.use('/api/haikaru',   haikaruRouter);

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[server] Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log(`  ║   🚀  HaikalDev Backend  is  running     ║`);
  console.log(`  ║   http://localhost:${PORT}                  ║`);
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
  console.log(`  ENV  : ${process.env.NODE_ENV || 'development'}`);
  console.log(`  PORT : ${PORT}`);
  console.log(`  TIME : ${new Date().toLocaleString()}`);
  console.log('');
});

module.exports = app;
