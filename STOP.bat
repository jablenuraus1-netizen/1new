@echo off
setlocal EnableExtensions
pushd "%~dp0"

echo Stopping Evercare Hospital Management System ^(HMS^)...

set APP_PORT=3001
if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%a in (".env") do (
    if /i "%%a"=="PORT" if not "%%b"=="" set APP_PORT=%%b
  )
)

set KILLED=0

taskkill /FI "WINDOWTITLE eq Evercare-HMS-Server*" /T /F >nul 2>&1
if not errorlevel 1 set KILLED=1

for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%APP_PORT% " ^| findstr "LISTENING"') do (
  if not "%%p"=="0" (
    taskkill /PID %%p /T /F >nul 2>&1
    if not errorlevel 1 set KILLED=1
  )
)

if "%KILLED%"=="1" (
  echo [OK] Evercare HMS server on port %APP_PORT% has been stopped.
) else (
  echo [INFO] No running Evercare HMS server was found on port %APP_PORT%.
)

if /i not "%~1"=="--no-pause" pause
popd
exit /b 0
