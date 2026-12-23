#!/bin/sh
# usage: tools/shot.sh out.png "query" [virtual-time-budget-ms]
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
"$E" --headless --use-angle=swiftshader --enable-unsafe-swiftshader --mute-audio --autoplay-policy=no-user-gesture-required --screenshot="$1" --window-size=960,540 --virtual-time-budget=${3:-1500} "file:///C:/Users/raian/Desktop/2 - Projetos e Programas/Jogo Power Rangers/index.html?$2" >/dev/null 2>&1
