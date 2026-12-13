@echo off
chcp 65001 >nul
title AKX Bot - arrancar al prender el PC
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "VBS=%STARTUP%\akx-bot.vbs"

if /i "%~1"=="quitar" (
  del "%VBS%" >nul 2>nul
  echo [OK] El bot ya no arrancara solo con Windows.
  timeout /t 6
  exit /b
)

where pm2 >nul 2>nul || (echo [!] Primero abre iniciar-oculto.bat una vez. & pause & exit /b 1)
> "%VBS%" echo CreateObject("Wscript.Shell").Run "cmd /c pm2 resurrect", 0, False
echo [OK] Listo: cuando prendas el PC, AKX Bot arrancara solo y oculto.
echo      Para quitarlo: abre una consola aqui y escribe  inicio-con-windows.bat quitar
timeout /t 8
