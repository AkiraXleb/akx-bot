@echo off
chcp 65001 >nul
title AKX Bot - lo que dice el bot (cerrar esta ventana NO apaga el bot)
call pm2 status akx
echo.
echo Mostrando mensajes del bot. Cierra la ventana cuando quieras: el bot sigue funcionando.
echo.
call pm2 logs akx --lines 40
