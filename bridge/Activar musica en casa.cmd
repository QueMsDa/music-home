@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist config.json (echo Falta config.json: copia config.ejemplo.json y complétalo. & pause & exit /b 1)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=(Get-Location).Path; $s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\MusicHome en casa.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"'+$d+'\oculto.vbs\"'; $s.WorkingDirectory=$d; $s.Save()"
wscript oculto.vbs
timeout /t 8 /nobreak >nul
echo.
echo Últimos avisos:
powershell -NoProfile -Command "Get-Content registro.txt -Tail 5 -Encoding UTF8"
echo.
echo Listo. Se encenderá solo con Windows. Puedes cerrar esta ventana.
pause
