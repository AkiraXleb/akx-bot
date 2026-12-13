@echo off
chcp 65001 >nul
title AKX Bot - vincular con WhatsApp
cd /d "%~dp0.."
where pm2 >nul 2>nul && call pm2 stop akx >nul 2>nul
if not exist "node_modules" call npm install
echo Escribe el numero del bot cuando lo pida. Cuando diga "Bot conectado", cierra esta ventana
echo y abre iniciar-oculto.bat para dejarlo en segundo plano.
echo.
call npm start
pause
