@echo off
title MedRisk AI Platform Launcher
echo ========================================================
echo   MedRisk AI — Starting Platform
echo ========================================================
echo.

echo Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "MedRisk Backend API" py api/main.py

timeout /t 2 >nul

echo Starting React Dashboard on http://localhost:5173 ...
cd dashboard
start "MedRisk Dashboard" npm run dev

echo.
echo ========================================================
echo   [OK] Both servers started in background windows!
echo   Dashboard: http://localhost:5173
echo   API Docs:  http://127.0.0.1:8000/docs
echo ========================================================
