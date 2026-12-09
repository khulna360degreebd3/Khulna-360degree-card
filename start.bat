@echo off
title Khulna Mail Photo Card Generator (Next.js)
cd /d "%~dp0"
if not exist ".next" (
  echo Building Next.js app for first launch...
  call npm run build
)
echo Starting Khulna Mail Photo Card Generator at http://localhost:3000 ...
start "" http://localhost:3000
call npm run start
pause
