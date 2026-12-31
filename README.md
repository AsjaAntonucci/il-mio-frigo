# Il mio frigo
Un vecchio tablet Android diventa il pannello del frigo: scansione dei prodotti, scadenze, avvisi, ricette, lista della spesa e sprechi. Lo stesso frigo si condivide con telefoni Android e iPhone.

- **Versione 4.0 (nuova grafica, in sviluppo):** https://asjaantonucci.github.io/il-mio-frigo/ — account e frigo condiviso si attivano quando l'archivio nuovo è pronto.
- **Versione 3.1 (in uso):** https://asjaantonucci.github.io/il-mio-frigo/v3/
- **App Android:** https://asjaantonucci.github.io/il-mio-frigo/frigo.apk

![Il frigo](anteprima/frigo.png)

## Cartelle
- `frontend/`: la 4.0, in React. Piano e progetto in [`docs/piano-4.0.md`](docs/piano-4.0.md) e [`docs/progetto-4.0.md`](docs/progetto-4.0.md).
- `app/`: la 3.1. Schermate, ricette e sincronizzazione (HTML, CSS e JavaScript, senza compilazione).
- `android/`: guscio Android con fotocamera, lettura della data e notifiche.
- `supabase/schema.sql`: archivio condiviso. Riceve i contenuti già cifrati dai dispositivi. Le modifiche successive sono in [`supabase/migrazioni/`](supabase/migrazioni/README.md).
- `test/`: prove automatiche. `ui.mjs` prova tutti i flussi in un browser a cinque dimensioni; `sync.test.js` usa l'archivio vero, dove crea e poi cancella un frigo di prova.
- `tools/`: strumenti per Windows con Git Bash. Si aspettano JDK, Gradle e SDK Android in `~/android-tools` o in `ANDROID_TOOLS`.
- `docs/`: [piano modifiche](docs/piano-modifiche.md), [best practices](docs/best-practices.md), [crediti delle foto](docs/crediti-foto.md), progetto e piano iniziali.

## Comandi
- `node tools/serve.js`: apre l'app su http://localhost:8123 (`/demo.html` per i dati di esempio).
- `npm test`: logica e coerenza dei file. `npm run test:ui`: schermate (serve Edge o Chrome). `npm run test:sync`: archivio vero. `npm run test:archivio`: schema e migrazioni su un PostgreSQL locale e temporaneo (prima `npm install`).
- `bash tools/build.sh`: crea `frigo.apk`.
- `bash tools/pubblica4.sh sito`: prepara tutto il sito in una cartella vuota (prima `npm ci` in `frontend/`).

## Pubblicazione
Il sito sta nel ramo `gh-pages`, che non si modifica a mano. A ogni push su `main`, [`sito.yml`](.github/workflows/sito.yml) esegue le prove, ricompila il sito e aggiorna `gh-pages`: `frontend/` (4.0) all'indirizzo principale, `app/` (3.1) in `v3/`. Se una prova fallisce, il sito resta com'era. [`versione.txt`](https://asjaantonucci.github.io/il-mio-frigo/versione.txt) dice da quale commit viene. `frigo.apk` è l'unico file che l'automatismo non tocca: si crea sul PC con la chiave di firma e si carica a mano in `gh-pages`.

## Crediti
Librerie incluse: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (licenza MIT). Dati e foto dei prodotti: [Open Food Facts](https://it.openfoodfacts.org) e archivi gemelli (ODbL, foto CC BY-SA). Foto dei freschi: Wikimedia Commons, [autori e licenze](docs/crediti-foto.md).

Per trovare le foto l'app invia a Open Food Facts il codice, oppure nome e marca del prodotto. Se si collegano più dispositivi, il contenuto del frigo viaggia cifrato; nell'archivio restano leggibili solo i nomi dei dispositivi e gli orari.
