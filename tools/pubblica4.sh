#!/bin/bash
# Prepara tutto il sito in <cartella>: la 4.0 all'indirizzo principale e la 3.1 in v3/.
# Lo usa .github/workflows/sito.yml a ogni push su main. Prima serve `npm ci` in frontend/.
set -e
S="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$1"; D="$(cd "$1" && pwd)"
if [ -n "$(ls -A "$D")" ]; then echo "La cartella $1 non è vuota" >&2; exit 1; fi
(cd "$S/frontend" && npm run build)
cp -r "$S/frontend/dist/." "$D/"
# Lo stesso nome della 3.1: solo così i telefoni che l'hanno installata si aggiornano.
[ -f "$D/sw.js" ] || cp "$S/tools/sw-passaggio.js" "$D/sw.js"
bash "$S/tools/pubblica.sh" "$D/v3"
# I link della 3.1 portano a frigo.apk all'indirizzo principale.
mv "$D/v3/README.md" "$D/v3/.nojekyll" "$D/"
if [ -f "$D/v3/frigo.apk" ]; then mv "$D/v3/frigo.apk" "$D/"; fi
