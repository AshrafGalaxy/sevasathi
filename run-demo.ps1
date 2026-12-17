$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $PythonExe)) {
    Write-Host "Backend virtual environment not found at $PythonExe" -ForegroundColor Red
    Write-Host "Run: cd backend; uv venv .venv; uv pip install -r requirements.txt --python .venv\Scripts\python.exe"
    exit 1
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "Frontend dependencies not found. Installing..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm install
    Pop-Location
}

Write-Host ""
Write-Host "Starting SevaSathi Demo..." -ForegroundColor Cyan
Write-Host "  Frontend : http://localhost:5173" -ForegroundColor Green
Write-Host "  Backend  : http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "  Press Ctrl+C to stop both servers." -ForegroundColor Yellow
Write-Host ""

$backendProc = Start-Process -FilePath $PythonExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--reload", "--reload-dir", "app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $BackendDir `
    -NoNewWindow `
    -PassThru

# Wait for FastAPI startup (including Supabase seeding) before starting Vite
for ($i = 0; $i -lt 30; $i++) {
    if ($backendProc.HasExited) { break }
    try {
        $null = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 1
        break
    } catch {
        Start-Sleep -Milliseconds 500
    }
}

$frontendProc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev -- --port 5173" `
    -WorkingDirectory $FrontendDir `
    -NoNewWindow `
    -PassThru

try {
    while (-not $backendProc.HasExited -and -not $frontendProc.HasExited) {
        Start-Sleep -Milliseconds 500
    }
}
finally {
    Write-Host "`nStopping SevaSathi servers..." -ForegroundColor Yellow
    if ($backendProc -and -not $backendProc.HasExited) {
        & taskkill /PID $backendProc.Id /T /F 2>$null | Out-Null
    }
    if ($frontendProc -and -not $frontendProc.HasExited) {
        & taskkill /PID $frontendProc.Id /T /F 2>$null | Out-Null
    }
    Write-Host "Stopped." -ForegroundColor Gray
}
