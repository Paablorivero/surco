@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:4268
node server/index.cjs --red
pause



