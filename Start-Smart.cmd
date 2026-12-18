@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd call npm ci --include=dev
if errorlevel 1 goto fail
if exist web\dist\index.html goto ready
:build
call npm run build
if errorlevel 1 goto fail
:ready
node local.cjs --open
if not errorlevel 1 exit /b
:fail
pause
