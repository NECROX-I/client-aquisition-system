@echo off
cd /d "%~dp0"
node --env-file=.env.research scripts/go.mjs
pause
