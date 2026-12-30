# Il mio frigo
Un vecchio tablet Android diventa il pannello del frigo: scansione dei prodotti, scadenze, avvisi, ricette, lista della spesa e sprechi. Lo stesso frigo si condivide con telefoni Android e iPhone.

- **Pagina web (iPhone e altri):** https://asjaantonucci.github.io/il-mio-frigo/
- **App Android:** https://asjaantonucci.github.io/il-mio-frigo/frigo.apk

![Il frigo](anteprima/frigo.png)

## Cartelle
- `app/`: schermate, ricette e sincronizzazione (HTML, CSS e JavaScript, senza compilazione).
- `android/`: guscio Android con fotocamera, lettura della data e notifiche.
- `supabase/schema.sql`: archivio condiviso. Riceve i contenuti già cifrati dai dispositivi. Le modifiche successive sono in [`supabase/migrazioni/`](supabase/migrazioni/README.md).
- `test/`: prove automatiche. `ui.mjs` prova tutti i flussi in un browser a cinque dimensioni; `sync.test.js` usa l'archivio vero, dove crea e poi cancella un frigo di prova.
- `tools/`: strumenti per Windows con Git Bash. Si aspettano JDK, Gradle e SDK Android in `~/android-tools` o in `ANDROID_TOOLS`.
- `docs/`: [piano modifiche](docs/piano-modifiche.md), [best practices](docs/best-practices.md), [crediti delle foto](docs/crediti-foto.md), progetto e piano iniziali.

## Comandi
- `node tools/serve.js`: apre l'app su http://localhost:8123 (`/demo.html` per i dati di esempio).
- `npm test`: logica e coerenza dei file. `npm run test:ui`: schermate (serve Edge o Chrome). `npm run test:sync`: archivio vero. `npm run test:archivio`: schema e migrazioni su un PostgreSQL locale e temporaneo (prima `npm install`).
- `bash tools/build.sh`: crea `frigo.apk`.
- `bash tools/pubblica.sh sito`: prepara i file della pagina web, che sta nel ramo `gh-pages`.

## Crediti
Librerie incluse: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (licenza MIT). Dati e foto dei prodotti: [Open Food Facts](https://it.openfoodfacts.org) e archivi gemelli (ODbL, foto CC BY-SA). Foto dei freschi: Wikimedia Commons, [autori e licenze](docs/crediti-foto.md).

Per trovare le foto l'app invia a Open Food Facts il codice, oppure nome e marca del prodotto. Se si collegano più dispositivi, il contenuto del frigo viaggia cifrato; nell'archivio restano leggibili solo i nomi dei dispositivi e gli orari.
