@echo off
chcp 65001 >nul
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('Startup')+'\MusicHome en casa.lnk') -ErrorAction SilentlyContinue; Get-NetTCPConnection -LocalPort 41877 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
echo Desactivado. Ya no se encenderá con Windows.
pause
