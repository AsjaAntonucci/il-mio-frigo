# Supabase

- `migrations/`, `functions/`, `templates/`, `config.jsonc`: ambiente di prova della 4.0 su questo computer. Serve Docker Desktop acceso.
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

**Non usare `supabase link`, `db push`, `config push` o `functions deploy`:** scriverebbero sul progetto vero.
