@echo off
setlocal
set "SERVER=%~dp0serve.mjs"
if not exist "%SERVER%" set "SERVER=%~dp0live\serve.mjs"
set "RUNTIME=node.exe"
where.exe node.exe >nul 2>nul
if not errorlevel 1 goto check
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%RUNTIME%" goto missing
:check
"%RUNTIME%" -e "process.exit(Number(process.versions.node.split('.')[0])>=20 ? 0 : 1)"
if errorlevel 1 goto missing
"%RUNTIME%" "%SERVER%" --lan --open
if not errorlevel 1 exit /b 0
echo Could not start the local meeting. See live/README.md for network options.
pause
exit /b 1
:missing
echo The LAN edition needs Node.js 20 or newer. Visit https://nodejs.org/
echo You can also use https://jianhui12.github.io/ResearchDrills/ in a browser.
pause
exit /b 1
