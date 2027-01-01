# Il mio frigo

Che cosa c'è in frigo, che cosa scade prima e che cosa cucinarci. Si scansiona il codice a barre, si vedono le scadenze sui ripiani, si divide il frigo e la lista della spesa con chi vive in casa.

**Aprila qui: https://asjaantonucci.github.io/il-mio-frigo/** — dal telefono, dal tablet o dal computer. Serve un account gratuito. Dal menu del browser si aggiunge alla schermata Home.

![Il frigo sul computer](anteprima/4.0-computer.png)

![Accesso, frigo e profilo sul telefono](anteprima/4.0-telefono.png)

## Che cosa fa
- **Aggiungi:** si inquadra il codice a barre. Nome, marca e formato si compilano da soli, resta da mettere la scadenza. Si può anche scrivere tutto a mano.
- **Frigo:** i prodotti stanno sui ripiani in ordine di scadenza, con ricerca e filtri per frigo, freezer e dispensa. All'apertura un avviso dice che cosa sta per scadere.
- **Ricette:** prima quelle che usano ciò che scade. Gli ingredienti che mancano vanno nella spesa con un tocco.
- **Spesa:** una lista sola per tutta la casa.
- **Profilo:** si invita chi vive con te (fino a 10 persone), si vedono gli sprechi degli ultimi sei mesi, si scaricano o si eliminano i propri dati.

Senza rete il frigo e la spesa si guardano soltanto: per modificare serve la connessione.

**Browser:** Chrome, Edge o Android con Chrome dalla versione 111, Safari (iPhone e iPad) dalla 16.4, Firefox dalla 128. Su quelli più vecchi la pagina rimanda alla 3.1.

## Chi usava la 3.1
- I prodotti si copiano nella 4.0: lo chiede l'app al primo accesso, sullo stesso dispositivo.
- La 3.1 resta qui: https://asjaantonucci.github.io/il-mio-frigo/v3/. Il pannello sul vecchio tablet continua a usarla.
- App Android della 3.1: https://asjaantonucci.github.io/il-mio-frigo/frigo.apk

## Cartelle
- `frontend/`: la 4.0, in React. Piano e progetto in [`docs/piano-4.0.md`](docs/piano-4.0.md) e [`docs/progetto-4.0.md`](docs/progetto-4.0.md).
- `app/`: la 3.1. Schermate, ricette e sincronizzazione (HTML, CSS e JavaScript, senza compilazione).
- `android/`: guscio Android con fotocamera, lettura della data e notifiche.
- `supabase/`: archivio. [Come si avvia, si copia e si ripristina](supabase/README.md). L'archivio della 3.1 sta in `schema.sql` e [`migrazioni/`](supabase/migrazioni/README.md).
- `test/`: prove automatiche. `ui.mjs` prova tutti i flussi in un browser a cinque dimensioni; `sync.test.js` usa l'archivio vero, dove crea e poi cancella un frigo di prova.
- `tools/`: strumenti per Windows con Git Bash. Si aspettano JDK, Gradle e SDK Android in `~/android-tools` o in `ANDROID_TOOLS`.
- `docs/`: [piano modifiche](docs/piano-modifiche.md), [best practices](docs/best-practices.md), [crediti delle foto](docs/crediti-foto.md), progetto e piano iniziali.

## Comandi
Per la 4.0, dalla cartella `frontend/` (prima `npm ci`):
- `npm test`: logica e componenti. `npm run lint`: controlli sul codice.
- `npx supabase start` dalla radice, poi `npm run locale`: l'app su http://127.0.0.1:4181/il-mio-frigo/ con un archivio di prova.
- `npm run test:dati` e `npx playwright test`: archivio di prova e schermate, in Edge, Firefox e WebKit. La prima volta `npx playwright install firefox webkit`. Il giro completo dura circa 15 minuti.

Per la 3.1 e l'archivio, dalla radice (prima `npm ci`):
- `node tools/serve.js`: apre la 3.1 su http://localhost:8123 (`/demo.html` per i dati di esempio).
- `npm test`: logica e coerenza dei file. `npm run test:ui`: schermate (serve Edge o Chrome). `npm run test:sync`: archivio vero. `npm run test:archivio` e `npm run test:permessi`: schema, migrazioni e permessi su un PostgreSQL temporaneo (su Windows serve Docker acceso).
- `bash tools/build.sh`: crea `frigo.apk`.
- `bash tools/pubblica4.sh sito`: prepara tutto il sito in una cartella vuota.
- `bash tools/salute.sh`: controlla che sito e archivio veri rispondano, senza scrivere niente.
- `bash tools/copia-database.sh`: copia l'archivio vero in `~/copie-frigo`, fuori dal progetto.

## Pubblicazione
Il sito sta nel ramo `gh-pages`, che non si modifica a mano. A ogni push su `main`, [`sito.yml`](.github/workflows/sito.yml) esegue le prove, ricompila il sito e aggiorna `gh-pages`: `frontend/` (4.0) all'indirizzo principale, `app/` (3.1) in `v3/`. Se una di queste prove fallisce, il sito resta com'era. [`versione.txt`](https://asjaantonucci.github.io/il-mio-frigo/versione.txt) dice da quale commit viene. `frigo.apk` è l'unico file che l'automatismo non tocca: si crea sul PC con la chiave di firma e si carica a mano in `gh-pages`.

Altri due controlli girano da soli: [`prove.yml`](.github/workflows/prove.yml) esegue a ogni push tutte le prove, anche quelle lente, ma non ferma la pubblicazione; [`salute.yml`](.github/workflows/salute.yml) controlla ogni giorno che sito e archivio rispondano. Se qualcosa non va, GitHub manda un'email.

## Dati personali
Che cosa si salva, dove e come si cancella è scritto nell'app: [Privacy](https://asjaantonucci.github.io/il-mio-frigo/#/privacy).

## Crediti
**4.0:** dati dei prodotti di [Open Food Facts](https://it.openfoodfacts.org) (ODbL). Programmi e caratteri con le loro licenze: nell'app, Profilo → Fonti e licenze.

**3.1:** librerie incluse [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (licenza MIT). Dati e foto dei prodotti: [Open Food Facts](https://it.openfoodfacts.org) e archivi gemelli (ODbL, foto CC BY-SA). Foto dei freschi: Wikimedia Commons, [autori e licenze](docs/crediti-foto.md).

Per trovare le foto la 3.1 invia a Open Food Facts il codice, oppure nome e marca del prodotto. Se si collegano più dispositivi, il contenuto del frigo viaggia cifrato; nell'archivio restano leggibili solo i nomi dei dispositivi e gli orari.
