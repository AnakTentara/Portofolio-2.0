@echo off
setlocal
cd /d "%~dp0"
title HaikalDev Portfolio — local via PM2 (localhost:25108)

echo ============================================================
echo  HaikalDev Portfolio — jalankan lokal lewat PM2
echo    haikaldev-api : backend Express  -> http://localhost:25099
echo    haikaldev-web : frontend build   -> http://localhost:25108
echo    Cloudflare     : https://haikaldev.my.id     -^> localhost:25108
echo                     https://be.haikaldev.my.id -^> localhost:25099
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js tidak ditemukan. Pasang dari nodejs.org dulu.
  goto :gagal
)

where pm2 >nul 2>&1
if errorlevel 1 (
  echo [ERROR] PM2 belum terpasang. Jalankan: npm install -g pm2
  goto :gagal
)

echo [1/4] Memeriksa dependensi frontend...
if not exist "node_modules" (
  echo        node_modules belum ada, menjalankan npm install...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :gagal
) else (
  echo        node_modules sudah ada.
)

echo [2/4] Memeriksa dependensi backend...
if not exist "backend\node_modules" (
  echo        backend\node_modules belum ada, menjalankan npm install...
  pushd backend
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    popd
    goto :gagal
  )
  popd
) else (
  echo        backend\node_modules sudah ada.
)

echo [3/4] Memeriksa build frontend...
if not exist "dist\index.html" (
  echo        dist belum ada, menjalankan npm run build...
  call npm run build
  if errorlevel 1 goto :gagal
) else (
  echo        dist sudah ada, melewati build.
  echo        ^(Hapus folder dist lalu jalankan lagi untuk build ulang.^)
)

echo [4/4] Menyalakan proses PM2...
call pm2 startOrReload ecosystem.local.config.cjs
if errorlevel 1 goto :gagal
call pm2 save

echo.
echo ============================================================
echo  Selesai! Buka:
echo    http://localhost:25108          ^(frontend lokal^)
echo    http://localhost:25099/api/health ^(cek backend^)
echo.
echo  Perintah berguna:
echo    pm2 logs haikaldev-web   ^(lihat log frontend^)
echo    pm2 logs haikaldev-api   ^(lihat log backend^)
echo    pm2 stop all             ^(berhenti semua^)
echo.
echo  Catatan Cloudflare:
echo    Cloudflared sudah berjalan sebagai Windows service.
echo    Pastikan di dashboard Cloudflare Zero Trust ada public
echo    hostname haikaldev.my.id     -^> http://localhost:25108
echo    hostname be.haikaldev.my.id -^> http://localhost:25099
echo ============================================================
echo.
if /i not "%~1"=="nopause" pause
exit /b 0

:gagal
echo.
echo [GAGAL] Perbaiki pesan di atas lalu jalankan run-local.bat lagi.
echo.
if /i not "%~1"=="nopause" pause
exit /b 1
