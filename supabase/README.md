# Supabase

- `migrations/`, `functions/`, `templates/`: archivio della 4.0, in uso. Le migrazioni già applicate non si modificano: ogni cambiamento va in un file nuovo.
- `config.jsonc`: ambiente di prova della 4.0 su questo computer. Serve Docker Desktop acceso.
- `migrazioni/`, `schema.sql`: archivio della 3.1, in uso.

| Comando, dalla radice del progetto | Che cosa fa |
|---|---|
| `npx supabase start` | avvia database, accesso ed email di prova |
| `npx supabase db reset` | ricrea il database locale con le migrazioni |
| `npx supabase stop` | spegne tutto |
| `npm --prefix frontend run prova` | riempie il frigo di un account di prova |
| `npm --prefix frontend run locale` | apre l'app su <http://127.0.0.1:4181/il-mio-frigo/> |

Una funzione nuova, o che usa un file in più di `frontend/src/`, si vede solo dopo `stop` e `start`.

Le email di prova si leggono su <http://127.0.0.1:54324>.

**Non usare `supabase link`, `db push`, `config push` o `functions deploy`:** scriverebbero sul progetto vero. Unica eccezione, il ripristino su un progetto nuovo.

## Copia di sicurezza
Il piano gratuito di Supabase non fa copie da scaricare. Con Docker acceso e dopo `npm ci`:
```
bash tools/copia-database.sh
```
Chiede l'indirizzo del database (in Supabase: Connect → Session pooler, con la password) e salva tutto in `~/copie-frigo`, con la data. Dal database legge soltanto. Le copie più vecchie di 30 giorni le cancella, come promette la pagina Privacy. La cartella contiene email e dati personali: va tenuta al sicuro e mai nel progetto, che è pubblico.

## Ripristino
Provato sull'archivio locale il 2027-01-01. Serve un progetto Supabase **nuovo e vuoto**, mai quello in uso, e `psql` installato. Dalla cartella della copia, con l'indirizzo del progetto nuovo in `NUOVO_DATABASE`:
```
psql "$NUOVO_DATABASE" -v ON_ERROR_STOP=1 -c "alter default privileges in schema public revoke all on tables from anon, authenticated" -c "alter default privileges in schema public revoke all on functions from anon, authenticated" -c "alter default privileges in schema public revoke all on sequences from anon, authenticated"
psql "$NUOVO_DATABASE" -v ON_ERROR_STOP=1 --single-transaction -f schema.sql
psql "$NUOVO_DATABASE" -v ON_ERROR_STOP=1 --single-transaction -c "set session_replication_role = replica" -f dati.sql
psql "$NUOVO_DATABASE" -c "select has_function_privilege('anon', 'public.conta_richiesta(uuid,int)', 'execute')"
```
Il primo comando serve perché la copia contiene i permessi dati, non quelli tolti. L'ultimo deve rispondere `f`. `ruoli.sql` di solito non serve.

Poi, a mano:
1. Le impostazioni di accesso, dall'elenco in [`docs/piano-4.0.md`](../docs/piano-4.0.md).
2. Le due funzioni, solo sul progetto nuovo, con la verifica del gettone spenta come in `config.jsonc`: `npx supabase functions deploy --no-verify-jwt --project-ref <progetto nuovo>`.
3. Indirizzo e chiave nuovi in `frontend/.env.production`, e per la 3.1 in `app/js/config.js`, `app/index.html` e `MainActivity.java`. L'app Android va ricompilata.

Le password degli account restano valide. Chi era dentro deve accedere di nuovo.
