@echo off
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
echo Starting MediaVault Desktop App...
if not exist "frontend\dist\index.html" (
  echo Building frontend bundle for first launch...
  call npm run build:frontend
)
call npm run desktop
