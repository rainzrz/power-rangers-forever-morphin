@echo off
cd /d "%~dp0"
echo Atualizando os rangers e as skins, aguarde...
python tools\pack_rangers.py
if errorlevel 1 (echo. & echo DEU ERRO: veja a mensagem acima.) else (echo. & echo PRONTO! Agora aperte F5 no jogo.)
pause
