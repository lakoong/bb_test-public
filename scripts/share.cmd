@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
node scripts/share.mjs
if errorlevel 1 pause
