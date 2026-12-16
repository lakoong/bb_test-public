@echo off
setlocal
cd /d "%~dp0" || goto failed
where node.exe >nul 2>&1 || goto missing
where npm.cmd >nul 2>&1 || goto missing
if not exist "node_modules\.bin\vite.cmd" goto install
if not exist "node_modules\.bin\tsc.cmd" goto install
if not exist "node_modules\qrcode\package.json" goto install
if not exist "dist\index.html" goto build
if not exist "dist\sw.js" goto build
if not exist "dist\assets\" goto build
node -e "const fs=require('node:fs'),t=fs.statSync('dist/sw.js').mtimeMs,changed=p=>fs.statSync(p).mtimeMs>t;process.exit(['index.html','package-lock.json','vite.config.ts','scripts/offline.mjs'].some(changed)||['src','public'].some(d=>fs.readdirSync(d,{recursive:true}).some(f=>changed(d+'/'+f)))?1:0)"
if errorlevel 1 goto build
goto run

:install
echo Installing Oven Note dependencies...
call npm.cmd ci --include=dev
if errorlevel 1 goto failed

:build
echo Building Oven Note...
call npm.cmd run build
if errorlevel 1 goto failed

:run
call npm.cmd start -- --open
if errorlevel 1 goto failed
exit /b 0

:missing
echo Install Node.js LTS with npm, then open start.cmd again.
goto done

:failed
echo Oven Note could not start. Check the message above.

:done
pause
exit /b 1
