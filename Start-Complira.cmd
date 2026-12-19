@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS and reopen this file.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\tsx.cmd" (
  echo Installing Complira dependencies. Internet access is required the first time.
  call npm.cmd ci
  if errorlevel 1 goto failed
)
echo Use the address printed below. Keep this window open while working.
echo Press Ctrl+C to stop Complira.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0
:failed
echo Complira could not start. Check the message above and close any other running copy.
pause
exit /b 1
