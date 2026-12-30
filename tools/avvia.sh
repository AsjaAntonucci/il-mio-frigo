#!/bin/bash
# avvia.sh <porta> <cartella immagini>: attende l'avvio, installa e apre l'app, salva una schermata.
A="${ANDROID_TOOLS:-$HOME/android-tools}"/sdk/platform-tools/adb.exe; D="$A -s emulator-$1"
for i in $(seq 100); do [ "$($D shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 1; done
$D install -r -g frigo.apk 2>&1 | tail -1
$D shell am start -W -n it.casa.frigo/.MainActivity | grep -E "Status|TotalTime"; sleep 6
$D exec-out screencap -p > "$2/$1.png"
echo "$1 WebView: $($D shell dumpsys package com.android.webview | grep -m1 versionName)"; $D shell wm size
$D logcat -d | grep -E "chromium.*(CONSOLE|ERROR)|AndroidRuntime" | tail -5
