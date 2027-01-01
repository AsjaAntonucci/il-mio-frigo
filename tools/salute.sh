#!/bin/bash
# Il sito e l'archivio rispondono? Non scrive niente e non usa segreti. Lo esegue ogni giorno .github/workflows/salute.yml.
set -u
S="$(cd "$(dirname "$0")/.." && pwd)"
SITO="${SITO:-https://asjaantonucci.github.io/il-mio-frigo/}"
valore() { grep "^$1=" "$S/frontend/.env.production" | cut -d= -f2- | tr -d '\r'; }
ARCHIVIO="${ARCHIVIO:-$(valore VITE_SUPABASE_URL)}"; CHIAVE="${CHIAVE:-$(valore VITE_SUPABASE_CHIAVE)}"
guasti=0

# prova <nome> <stato atteso> <testo atteso> <indirizzo> [opzioni di curl]. Tre tentativi: un singhiozzo della rete non è un guasto.
prova() {
  local nome="$1" stato="$2" testo="$3" url="$4" r=""; shift 4
  for n in 1 2 3; do
    r="$(curl -sS -m 20 -w '\n%{http_code}' "$@" "$url" 2>&1)"
    if [ "${r##*$'\n'}" = "$stato" ] && grep -q -- "$testo" <<< "$r"; then echo "✔ $nome"; return; fi
    [ "$n" = 3 ] || sleep "${PAUSA:-10}"
  done
  echo "✖ $nome: stato ${r##*$'\n'}, atteso $stato"; guasti=$((guasti + 1))
}

prova 'Sito, 4.0' 200 '<title>' "$SITO"
prova 'Sito, senza rete' 200 'addEventListener' "${SITO}sw.js"
prova 'Sito, 3.1' 200 'app.js' "${SITO}v3/"
prova 'App Android' 200 '' "${SITO}frigo.apk" -I
prova 'Accesso' 200 'GoTrue' "$ARCHIVIO/auth/v1/health" -H "apikey: $CHIAVE"
# Senza account il database deve rispondere di no: vuol dire che è acceso e che i permessi tengono.
prova 'Database' 401 '42501' "$ARCHIVIO/rest/v1/articolo?select=id&limit=1" -H "apikey: $CHIAVE"
prova 'Ricerca prodotti' 401 '' "$ARCHIVIO/functions/v1/cerca-prodotto" -X POST -H "Origin: $(cut -d/ -f1-3 <<< "$SITO")" -H "apikey: $CHIAVE" -H 'content-type: application/json' -d '{}'
prova 'Eliminazione account' 401 '' "$ARCHIVIO/functions/v1/elimina-account" -X POST -H "Origin: $(cut -d/ -f1-3 <<< "$SITO")" -H "apikey: $CHIAVE" -H 'content-type: application/json' -d '{}'
[ "$guasti" = 0 ] || { echo "$guasti controlli non riusciti"; exit 1; }
