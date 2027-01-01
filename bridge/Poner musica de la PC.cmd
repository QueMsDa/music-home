@echo off
chcp 65001 >nul
title Musica de la PC
cd /d "%~dp0"
echo Mientras esta ventana siga abierta, la musica continua. Para pararla di: Ok Google, para.
echo.
node tocar-pc.js musica-pc.txt 35
pause
