@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\next.cmd call npm ci --include=dev
if errorlevel 1 goto fail
if not exist dist\main.js goto build
if exist web\.next\BUILD_ID goto ready
:build
call npm run build
if errorlevel 1 goto fail
:ready
node local.cjs --open
if not errorlevel 1 exit /b
:fail
pause
