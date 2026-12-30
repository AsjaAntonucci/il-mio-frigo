#!/bin/bash
# finale.sh <porta> <avd> <cartella>: accende l'emulatore, prova completa, orizzontale e sportello.
T="${ANDROID_TOOLS:-$HOME/android-tools}"; W=$(cygpath -w "$T"); A="timeout 45 $T/sdk/platform-tools/adb.exe -s emulator-$1"; R="$PWD"
export ANDROID_AVD_HOME="$W\avd" ANDROID_SDK_ROOT="$W\sdk"
(cd $T/sdk/emulator && ./emulator.exe -avd $2 -port $1 -no-window -no-audio -no-snapshot -no-boot-anim -gpu host > $T/$2.log 2>&1; echo "$1 emulatore chiuso, codice $?") &
for i in $(seq 90); do [ "$($A shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 1; done
$A install -r -g "$R/frigo.apk" 2>&1 | tail -1
[ -n "$SOLO_PORTA" ] || python -u tools/prova.py $1 $3 | grep -E "None|modulo|pop-up|sveglia|notifica|brusco|errori"
$A shell "settings put system accelerometer_rotation 0; settings put system user_rotation 1; am force-stop it.casa.frigo"; sleep 1
$A shell "am start -n it.casa.frigo/.MainActivity >/dev/null; for i in 1 2 3 4 5 6; do screencap -p /sdcard/p\$i.png; done; sleep 3; screencap -p /sdcard/p7.png"
for i in 1 2 3 4 5 6 7; do MSYS_NO_PATHCONV=1 $A exec-out cat /sdcard/p$i.png > $3/$1-p$i.png; done
$A shell "settings put system user_rotation 0"; echo "$1 completata, stato: $($A get-state 2>&1)"
$A reboot 2>/dev/null || true; $A emu kill >/dev/null; wait
