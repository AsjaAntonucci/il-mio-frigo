#!/bin/bash
# Copia i sorgenti in un percorso corto (limite dei percorsi di Windows) e crea l'APK.
T="${ANDROID_TOOLS:-$HOME/android-tools}"; W=$(cygpath -w "$T"); B=$T/build; S="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p $B/app $B/web && cp -r "$S/android/." $B/ && cp -r "$S/app/." $B/web/ || exit 1
export JAVA_HOME="$W\jdk" ANDROID_HOME="$W\sdk" GRADLE_USER_HOME="$W\gradle-home"
cd $B && $T/gradle-8.9/bin/gradle.bat --console=plain --parallel --build-cache assembleRelease 2>&1 | grep -vE "^> Task|^$" | tail -30
cp $B/app/build/outputs/apk/release/app-release.apk "$S/frigo.apk" && ls -la "$S/frigo.apk"
