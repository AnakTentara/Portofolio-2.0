/**
 * PM2 config LOKAL untuk Portofolio HaikalDev.
 *
 *   pm2 startOrReload ecosystem.local.config.cjs   (atau jalankan run-local.bat)
 *
 *   haikaldev-api : backend Express (port 25099)
 *   haikaldev-rust: engine AI Rust (port 25101)
 *   haikaldev-web : frontend hasil `npm run build` (vite preview, port 25108)
 *   nanikore-web  : website NaniKore-Group (vite preview, port 25110)
 *
 * Cloudflare Zero Trust tunnel (Cloudflared service) meneruskan:
 *   https://haikaldev.my.id     -> http://localhost:25108
 *   https://be.haikaldev.my.id  -> http://localhost:25099
 *   (NaniKore-Group domain)     -> http://localhost:25110
 */
const path = require('path');

const MAIN = __dirname;
const BACKEND = path.join(MAIN, 'backend');
const VITE_BIN = path.join(MAIN, 'node_modules', 'vite', 'bin', 'vite.js');
const NANIKORE_DIR = 'D:\\haikaliut\\NaniKore-Group';
const NANIKORE_VITE_BIN = path.join(NANIKORE_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

module.exports = {
  apps: [
    {
      name: 'haikaldev-api',
      cwd: BACKEND,
      script: 'src/server.js',
      autorestart: true,
      max_restarts: 20,
      restart_delay: 3000,
      max_memory_restart: '250M',
      time: true,
      env: {
        NODE_ENV: 'production',
        PORT: 25099,
        EH_RUST_URL: 'http://127.0.0.1:25101',
      },
    },
    {
      name: 'haikaldev-rust',
      cwd: BACKEND,
      script: path.join(BACKEND, 'bin', 'eh_ai_engine.exe'),
      interpreter: 'none',
      autorestart: true,
      max_restarts: 20,
      restart_delay: 2000,
      max_memory_restart: '120M',
      time: true,
      env: {
        EH_RUST_PORT: 25101,
      },
    },
    {
      name: 'haikaldev-web',
      cwd: MAIN,
      script: VITE_BIN,
      args: 'preview --port 25108 --host 0.0.0.0',
      autorestart: true,
      max_restarts: 20,
      restart_delay: 3000,
      max_memory_restart: '250M',
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'nanikore-web',
      cwd: NANIKORE_DIR,
      script: NANIKORE_VITE_BIN,
      args: 'preview --port 25110 --host 0.0.0.0 --strictPort',
      autorestart: true,
      max_restarts: 20,
      restart_delay: 3000,
      max_memory_restart: '200M',
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
