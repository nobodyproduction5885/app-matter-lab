@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required.
  pause
  exit /b 1
)
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 1; Start-Process 'http://127.0.0.1:3180'"
echo Starting Matter Lab at http://127.0.0.1:3180
echo Press Ctrl+C to stop.
node tools\serve.mjs dist
