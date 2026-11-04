@echo off
setlocal
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo npm is unavailable. Install Node.js and reopen your terminal.
  exit /b 1
)
pushd "%~dp0console" || exit /b 1
if not exist "node_modules\.bin\vite.cmd" (
  echo Dependencies are missing. Run setup.cmd from the SafeAct project folder first.
  popd
  exit /b 1
)
call node scripts/build-anpr-styles.mjs
if errorlevel 1 goto failed
echo Starting SafeAct. Keep this terminal open. Press Ctrl+C to stop.
call npm.cmd run dev -- --host 127.0.0.1 --port 5000 --strictPort
if errorlevel 1 goto failed
popd
exit /b 0
:failed
popd
echo SafeAct could not start. Check the error above. If port 5000 is occupied, stop its existing server first.
exit /b 1
