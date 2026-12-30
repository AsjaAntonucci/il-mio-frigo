#!/bin/bash
# Scatta tutte le schermate in parallelo con Edge: foto.sh <cartella>
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; O=$(cygpath -m "$(realpath "$1")")
s(){ "$E" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(cygpath -w "$TEMP")\\frigo-$1" --window-size=$3 --virtual-time-budget=9000 --screenshot="$O/$1.png" "http://localhost:8123/demo.html?$2" >/dev/null 2>&1; }
s frigo "v=1" 1280,800 & s avviso "" 1280,800 & s ricette "v=1&t=Ricette" 1280,800 & s dispensa "v=1&t=Dispensa" 1280,800 &
s freezer "v=1&t=Freezer" 1280,800 & s verticale "v=1" 690,1100 & s ricetta "v=1&t=Idea" 1280,800 & s sprechi "v=1&t=Sprechi" 1280,800 & wait
