@echo off
cd /d "%~dp0"
echo Atualizando as skins, aguarde...
python tools\skin_sheet.py update
if errorlevel 1 (echo. & echo DEU ERRO: veja a mensagem acima.) else (echo. & echo PRONTO! Agora aperte F5 no jogo.)
pause
