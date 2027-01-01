#!/bin/bash
# Copia l'archivio vero in una cartella di questo computer, FUORI dal progetto: contiene email e dati personali.
# Dal database legge soltanto. Uso, con Docker acceso e dopo npm ci: bash tools/copia-database.sh [cartella]
# Chiede l'indirizzo del database: in Supabase, Connect → Session pooler, con la password al posto di [YOUR-PASSWORD].
set -euo pipefail
umask 077
S="$(cd "$(dirname "$0")/.." && pwd)"
D="${1:-$HOME/copie-frigo}/$(date +%Y-%m-%d_%H-%M-%S)"
mkdir -p "$D"; D="$(cd "$D" && pwd)"
case "$D/" in "$S"/*) rmdir "$D"; echo "Scegli una cartella fuori dal progetto: è pubblico" >&2; exit 1;; esac
if ! docker info > /dev/null 2>&1; then rmdir "$D"; echo "Docker è spento: aprilo e riprova" >&2; exit 1; fi
if [ -z "${DATABASE:-}" ]; then read -rsp "Indirizzo del database (non si vede mentre lo incolli): " DATABASE; echo; fi
case "$DATABASE" in postgres://*@*|postgresql://*@*) ;; *) rmdir "$D"; echo "Non è l'indirizzo del database: comincia con postgresql://" >&2; exit 1;; esac
fine() { if [ "$1" != 0 ]; then rm -f "$D"/{ruoli,schema,dati,accesso}.sql "$D/errori.txt"; rmdir "$D"; echo "Copia non riuscita: non ho lasciato niente" >&2; fi; }
trap 'fine $?' EXIT
cd "$S"
copia() {
  local file="$1"; shift
  if ! npx --no-install supabase db dump --db-url "$DATABASE" -f "$(cygpath -m "$D" 2> /dev/null || echo "$D")/$file" "$@" > /dev/null 2> "$D/errori.txt"; then
    # Mai l'indirizzo sullo schermo: contiene la password.
    grep -vF -e '://' -e "$DATABASE" "$D/errori.txt" | tail -3 >&2; exit 1
  fi
  test -s "$D/$file"
}
copia ruoli.sql --role-only
copia schema.sql
copia dati.sql --data-only --use-copy
# La copia di Supabase lascia fuori ciò che abbiamo attaccato alla sua tabella degli account: senza, i nuovi iscritti non avrebbero un frigo.
copia accesso.sql --schema auth
grep -E '^CREATE (OR REPLACE )?TRIGGER .* ON "auth"\."users" ' "$D/accesso.sql" >> "$D/schema.sql" || { echo "Nella copia manca il frigo dei nuovi account" >&2; exit 1; }
rm "$D/errori.txt" "$D/accesso.sql"
for t in auth.users public.articolo public.movimento public.spesa; do
  # Le tabelle vuote ci sono lo stesso: se manca la riga COPY la copia è incompleta.
  awk -v t="$t" -v q="COPY \"${t/./\".\"}\"" 'index($0, q) == 1 { c = 1; n = 0; next } c && $0 == "\\." { print t ": " n; f = 1; exit } c { n++ } END { if (!f) exit 1 }' "$D/dati.sql" || { echo "Nella copia manca $t" >&2; exit 1; }
done
echo "Copia fatta in $D"
# La pagina Privacy promette che le copie durano al massimo 30 giorni. Si toccano solo le cartelle fatte da qui, e solo quando c'è già la copia nuova.
for v in "$(dirname "$D")"/????-??-??_??-??-??; do
  [ -f "$v/dati.sql" ] && [ -n "$(find "$v" -prune -mtime +29)" ] || continue
  rm -f "$v"/{ruoli,schema,dati}.sql && rmdir "$v" && echo "Tolta la copia scaduta $(basename "$v")"
done
