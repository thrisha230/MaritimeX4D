@echo off
title Maritime AI Intelligence Platform Runner

echo ====================================================
echo   Starting Maritime AI Intelligence Platform
echo ====================================================
echo.

:: Start FastAPI Backend
echo Starting FastAPI Backend on http://localhost:8000...
set "PYTHONPATH=%~dp0"
set "PY_EXE=%~dp0.venv\Scripts\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=C:\Users\TRISHA.R\AppData\Local\Programs\Python\Python313\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=python"
start "Backend" cmd /k ""%PY_EXE%" -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload"

:: Wait a moment for backend to initialize
timeout /t 2 /nobreak > nul

:: Start Vite React Frontend
echo Starting Vite React Frontend on http://localhost:3000...
start "Frontend" npm run dev --prefix frontend

echo.
echo ====================================================
echo Both Backend and Frontend have been launched!
echo - Frontend UI:        http://localhost:3000
echo - Backend API Docs:   http://localhost:8000/docs
echo ====================================================
pause
