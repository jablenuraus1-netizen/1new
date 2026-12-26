@echo off
setlocal EnableExtensions
pushd "%~dp0"

echo ============================================================================
echo   STARTING EVERCARE HOSPITAL MANAGEMENT SYSTEM (HMS)
echo ============================================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Run INSTALL.bat first after installing Node.js LTS.
  pause
  popd
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Dependencies missing. Running INSTALL.bat first...
  call INSTALL.bat --no-pause
  if errorlevel 1 (
    pause
    popd
    exit /b 1
  )
)

if not exist ".env" (
  echo [INFO] .env missing. Running INSTALL.bat to configure local environment...
  call INSTALL.bat --no-pause
  if errorlevel 1 (
    pause
    popd
    exit /b 1
  )
)

if not exist "server\dist\index.js" (
  echo [INFO] Building backend bundle...
  call npm run build
  if errorlevel 1 (
    pause
    popd
    exit /b 1
  )
)

if not exist "client\dist\index.html" (
  echo [INFO] Building frontend bundle...
  call npm run build
  if errorlevel 1 (
    pause
    popd
    exit /b 1
  )
)

call npm run prisma:setup
if errorlevel 1 (
  echo [ERROR] Database check failed.
  pause
  popd
  exit /b 1
)

set APP_PORT=3001
for /f "usebackq tokens=1,* delims==" %%a in (".env") do (
  if /i "%%a"=="PORT" if not "%%b"=="" set APP_PORT=%%b
)

netstat -ano | findstr ":%APP_PORT% " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo [INFO] Evercare HMS appears to be already running on port %APP_PORT%.
  start "" "http://localhost:%APP_PORT%"
  popd
  exit /b 0
)

echo Launching HMS server on http://localhost:%APP_PORT% ...
start "Evercare-HMS-Server" cmd /c "node server\dist\index.js || pause"

echo Waiting for server health check...
node -e "const http=require('http');const port=process.env.APP_PORT||'3001';const deadline=Date.now()+35000;(function poll(){http.get('http://127.0.0.1:'+port+'/api/health',(r)=>{if(r.statusCode===200){process.exit(0);}else retry();}).on('error',retry);function retry(){if(Date.now()>deadline){console.error('[ERROR] Server did not respond in time.');process.exit(1);}setTimeout(poll,750);}})();"
if errorlevel 1 (
  echo Check the Evercare-HMS-Server console window for error details.
  pause
  popd
  exit /b 1
)

echo [OK] Evercare HMS is running at http://localhost:%APP_PORT%
echo Opening browser...
start "" "http://localhost:%APP_PORT%"
echo Use STOP.bat when you want to shut down the hospital server.
popd
exit /b 0
