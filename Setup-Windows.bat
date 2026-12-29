@echo off
title easyOBS v2.0.0 — Windows 1-Click Auto Setup (by Kawsar)
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup-windows.ps1" %*
pause
