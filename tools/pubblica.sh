#!/bin/bash
# Prepara i file della 3.1 (schermate e, se c'è, frigo.apk) in <cartella>, con una nuova versione per l'uso senza internet.
set -e
S="$(cd "$(dirname "$0")/.." && pwd)"; mkdir -p "$1"; cp -r "$S/app/." "$1/"; touch "$1/.nojekyll"
if [ -f "$S/frigo.apk" ]; then cp "$S/frigo.apk" "$1/"; else echo "frigo.apk non c'è: sul sito resta quello già pubblicato" >&2; fi
V=$(cd "$S/app" && find . -type f | sort | xargs sha1sum | sha1sum | cut -c1-10); sed -i "s/frigo-VERSIONE/frigo-$V/" "$1/sw.js"
cat > "$1/README.md" <<'F'
# Il mio frigo
App per tenere d'occhio le scadenze, con ricette e lista della spesa, condivisa tra tablet Android, telefoni Android e iPhone.
Librerie incluse: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (licenza MIT). Dati dei prodotti: [Open Food Facts](https://it.openfoodfacts.org).
F
