Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "  Starting Maritime AI Intelligence Platform" -ForegroundColor Cyan
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host ""

$rootPath = $PSScriptRoot
$inferencePython = Join-Path $rootPath ".venv-inference\Scripts\python.exe"
if (-not (Test-Path $inferencePython)) {
    Write-Error "Local inference environment is missing. Run: py -3.13 -m venv .venv-inference; .\.venv-inference\Scripts\python.exe -m pip install -r backend\requirements-inference.txt"
    exit 1
}

# Detect Python virtual environment or Python 3.13 where project dependencies are installed
$pyPath = Join-Path $rootPath ".venv\Scripts\python.exe"
if (-not (Test-Path $pyPath)) {
    $pyPath = "C:\Users\TRISHA.R\AppData\Local\Programs\Python\Python313\python.exe"
}
if (-not (Test-Path $pyPath)) {
    $pyPath = "python"
}

Write-Host "Starting local Roboflow RF-DETR inference on http://localhost:9001..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory $rootPath -ArgumentList "-NoExit", "-Command", "& '$inferencePython' scripts\run_local_roboflow.py"

Start-Sleep -Seconds 3

Write-Host "Starting FastAPI Backend on http://localhost:8000 using $pyPath..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory $rootPath -ArgumentList "-NoExit", "-Command", "`$env:PYTHONPATH='$rootPath'; & '$pyPath' -m uvicorn backend.app.main:app --reload --port 8000"

Start-Sleep -Seconds 2

Write-Host "Starting Vite React Frontend on http://localhost:3000..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory (Join-Path $rootPath "frontend") -ArgumentList "-NoExit", "-Command", "npm run dev"

Write-Host ""
Write-Host "===================================================" -ForegroundColor Green
Write-Host "Local inference, Backend, and Frontend have been launched!" -ForegroundColor Green
Write-Host "  - Frontend UI:      http://localhost:3000" -ForegroundColor Green
Write-Host "  - Backend API Docs: http://localhost:8000/docs" -ForegroundColor Green
Write-Host "  - Local inference:  http://localhost:9001/health" -ForegroundColor Green
Write-Host "===================================================" -ForegroundColor Green
