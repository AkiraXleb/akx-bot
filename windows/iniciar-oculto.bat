@echo off
chcp 65001 >nul
title AKX Bot - iniciar en segundo plano
cd /d "%~dp0.."

where node >nul 2>nul || (echo [X] No encontre Node.js. Instalalo desde https://nodejs.org y vuelve a intentar. & pause & exit /b 1)

if not exist "node_modules" (
  echo Instalando dependencias del bot...
  call npm install || (echo [X] Fallo npm install. & pause & exit /b 1)
)

if not exist "auth\creds.json" (
  echo [!] El bot aun no esta vinculado a WhatsApp.
  echo     Primero abre "vincular.bat", vincula con el codigo y luego vuelve a abrir este archivo.
  pause
  exit /b 1
)

where pm2 >nul 2>nul || (
  echo Instalando pm2 ^(una sola vez^)...
  call npm install -g pm2 || (echo [X] No pude instalar pm2. & pause & exit /b 1)
)

call pm2 describe akx >nul 2>nul && (
  call pm2 restart akx --stop-exit-codes 43 >nul
) || (
  call pm2 start launcher.js --name akx --stop-exit-codes 43 >nul
)
call pm2 save >nul

echo.
echo [OK] AKX Bot esta corriendo en segundo plano. Ya puedes cerrar esta ventana.
echo      Para verlo: ver-logs.bat   ^|   Para apagarlo: detener.bat
echo.
timeout /t 8
