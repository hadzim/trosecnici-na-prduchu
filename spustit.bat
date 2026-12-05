@echo off
setlocal
cd /d "%~dp0"
title Ostrov Prduch
where node >nul 2>nul
if errorlevel 1 (
  echo Pro spusteni je potreba Node.js. Nainstalujte jej z https://nodejs.org/
  pause
  exit /b 1
)
if not exist node_modules\vite\bin\vite.js (
  echo Pripravujeme hru. Pri prvnim spusteni je potreba internet.
  call npm.cmd ci
  if errorlevel 1 goto chyba
)
echo Pripravujeme ostrov Prduch...
call npm.cmd run build
if errorlevel 1 goto chyba
node scripts\serve.mjs --open
if errorlevel 1 goto chyba
exit /b 0
:chyba
echo.
echo Hru se nepodarilo spustit. Zkopirujte prosim zpravu vyse.
pause
exit /b 1
