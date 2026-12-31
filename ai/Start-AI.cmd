@echo off
setlocal
cd /d "%~dp0"
title ResearchDrills - Local Qwen
echo ResearchDrills / Qwen3 4B / Windows x64
echo The first run verifies and downloads about 2.5 GB to your local app data.
echo Keep this window open while using the local model. Ctrl+C to exit.
where.exe py.exe >nul 2>nul
if not errorlevel 1 (
  py -3 -I -B local.py
) else (
  python.exe -I -B local.py
)
if errorlevel 1 (
  echo Check that Python 3.10 or newer, Windows curl, and sufficient disk space are available.
  pause
)
endlocal
