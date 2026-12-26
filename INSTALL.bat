@echo off
setlocal EnableExtensions
pushd "%~dp0"

echo ============================================================================
echo   EVERCARE HOSPITAL MANAGEMENT SYSTEM (HMS) - WINDOWS LOCAL INSTALLER
echo ============================================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Please install Node.js LTS ^(v20 or v22^) from https://nodejs.org/ and re-run INSTALL.bat.
  pause
  popd
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH. Please reinstall Node.js LTS from https://nodejs.org/.
  pause
  popd
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [1/6] Detected Node.js %NODE_VER%

if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo [2/6] Created .env from .env.example
  ) else (
    echo [ERROR] .env.example not found.
    pause
    popd
    exit /b 1
  )
) else (
  echo [2/6] Existing .env preserved
)

echo [3/6] Ensuring local JWT security secrets and SQLite configuration in .env...
node -e "const fs=require('fs'),c=require('crypto');let txt=fs.readFileSync('.env','utf8');const ensure=(k,v)=>{const r=new RegExp('^'+k+'=.*$','m');if(!r.test(txt))txt+='\n'+k+'='+v;else txt=txt.replace(r,(m)=>m.split('=')[1].trim()?m:k+'='+v);};ensure('PORT','3001');ensure('CLIENT_URL','http://localhost:3001');ensure('DATABASE_URL','file:./prisma/dev.db');ensure('JWT_SECRET',c.randomBytes(48).toString('base64url'));ensure('JWT_REFRESH_SECRET',c.randomBytes(48).toString('base64url'));fs.writeFileSync('.env',txt.replace(/\r?\n/g,'\r\n'));"
if errorlevel 1 (
  echo [ERROR] Failed to configure .env
  pause
  popd
  exit /b 1
)

echo [4/6] Installing Node.js workspace dependencies ^(root, server, client^)...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install failed. Check internet connection or Node.js version.
  pause
  popd
  exit /b 1
)

echo [5/6] Generating Prisma Client and initializing local SQLite database...
call npm run prisma:generate
if errorlevel 1 (
  echo [ERROR] Prisma generate failed.
  pause
  popd
  exit /b 1
)

call npm run prisma:setup
if errorlevel 1 (
  echo [ERROR] Database initialization failed.
  pause
  popd
  exit /b 1
)

echo [6/6] Building backend TypeScript and frontend production bundle...
call npm run build
if errorlevel 1 (
  echo [ERROR] Application build failed.
  pause
  popd
  exit /b 1
)

echo.
echo ============================================================================
echo   INSTALLATION COMPLETE
echo ============================================================================
echo   Database : prisma\dev.db ^(persistent local SQLite storage^)
echo   Start    : Double-click START.bat
echo   Stop     : Double-click STOP.bat
echo   Login    : super_admin@hospital.com / Admin@123 ^(change after first login^)
echo ============================================================================
echo.
if /i not "%~1"=="--no-pause" pause
popd
exit /b 0
