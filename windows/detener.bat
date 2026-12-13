@echo off
chcp 65001 >nul
title AKX Bot - detener
where pm2 >nul 2>nul || (echo pm2 no esta instalado: el bot no corre en segundo plano. & pause & exit /b)
call pm2 stop akx
call pm2 save >nul
echo.
echo [OK] AKX Bot apagado. Para encenderlo otra vez: iniciar-oculto.bat
timeout /t 6
