@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Install Node.js, reopen your terminal, and run setup.cmd again.
  exit /b 1
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo npm is required. Repair your Node.js installation and run setup.cmd again.
  exit /b 1
)
pushd "%~dp0console" || exit /b 1
call npm.cmd ci
if errorlevel 1 goto failed
call npm.cmd run build
if errorlevel 1 goto failed
popd
echo Setup complete. Run start.cmd to start SafeAct at http://localhost:5000
exit /b 0
:failed
popd
echo Setup failed. Check the error above before starting SafeAct.
exit /b 1
