@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 goto python
py -3 -m http.server 8000 --bind 127.0.0.1 --directory web
goto end
:python
python -m http.server 8000 --bind 127.0.0.1 --directory web
:end
if errorlevel 1 echo Install Python 3.10+ or check port 8000.
pause
