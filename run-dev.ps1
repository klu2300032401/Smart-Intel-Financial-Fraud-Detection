# Smart Intel Financial Fraud Detection System
# Development Server Startup Script (Windows PowerShell)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Starting Smart Intel Financial Fraud Detection System   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

if (-not $env:DB_PASSWORD) {
    Write-Host "NOTE: DB_PASSWORD is not set in this shell. Set `$env:DB_PASSWORD='your_mysql_password'` before running if MySQL requires a password." -ForegroundColor Yellow
}

# 1. Start Python ML Prediction Service in a new window
Write-Host "--> Launching Python ML Prediction Service on http://127.0.0.1:5001 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit -Command 'cd ml; python app.py'"

# 2. Wait 2 seconds for ML service to load models
Start-Sleep -Seconds 2

# 3. Start backend Spring Boot server in a new window
Write-Host "--> Launching Spring Boot Backend on http://localhost:8081 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit -Command 'cd backend; mvn spring-boot:run'"

# 4. Wait 3 seconds
Start-Sleep -Seconds 3

# 5. Start React Vite frontend server in a new window
Write-Host "--> Launching React Vite Frontend on http://localhost:5173 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit -Command 'cd frontend; npm run dev'"

Write-Host ""
Write-Host "All three services are starting up in separate terminal windows." -ForegroundColor Green
Write-Host "- Python ML API: http://127.0.0.1:5001" -ForegroundColor Green
Write-Host "- Backend API:   http://localhost:8081" -ForegroundColor Green
Write-Host "- Frontend UI:   http://localhost:5173" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
