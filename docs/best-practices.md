# Best practices: rilasciare senza regressioni

Valgono per ogni modifica a questo progetto. Il piano in corso è in [piano-modifiche.md](piano-modifiche.md).

## 1. Prima di scrivere codice
- Ogni lavoro parte da una riga nel piano: problema, dove, come si verifica.
- Leggere il codice che si sta per toccare e chi lo usa. Le schermate condividono `sheet`, `pic`, `form`: una modifica lì si vede ovunque.
- Lavorare su un ramo. `main` resta sempre pubblicabile.
- Prendere la situazione di partenza: test verdi e schermate, per poter confrontare.

## 2. Mentre si scrive
- **Una correzione, un test.** Prima il test che fallisce, poi la correzione. Il test resta.
- Logica in moduli senza schermo e senza rete (`core.js`, `sync.js`, `foto.js`): la rete si passa come parametro, così si prova con risposte finte.
- Modifiche piccole. Niente riscritture di ciò che funziona, niente refactoring mescolati a una correzione.
- Compatibilità: niente `?.`, `??`, `grid`, `gap` nei flex, `sticky` solo dentro `@supports`.
- Testi presi da fuori (nomi, marche, link) sempre con `textContent`, mai come HTML. `innerHTML` solo per i disegni del progetto.

## 3. Dati: la parte che non si può sbagliare
- I dati degli utenti esistono già. Ogni campo nuovo è **facoltativo** e il codice funziona se manca.
- Non cambiare significato a un campo esistente e non rinominarlo.
- Dispositivi con versioni diverse condividono lo stesso frigo: quello che scrive la versione nuova deve essere leggibile dalla vecchia, e viceversa. Valori sconosciuti: ripiego, mai errore.
- Ciò che il dispositivo ricava da solo (foto trovate, preferenze) non entra nella sincronizzazione.
- Modifiche allo schema Supabase: solo aggiunte, prima su un ramo di prova, mai insieme al rilascio delle schermate.

## 4. Rete e servizi esterni
- Ogni chiamata ha un tempo massimo e un comportamento quando fallisce. L'app deve restare usabile senza internet.
- Rispettare i limiti dei servizi: una ricerca alla volta, pausa tra le ricerche automatiche, risultati ricordati (anche quelli vuoti).
- Un errore di rete non è "non trovato": non va ricordato come tale.
- Accettare solo indirizzi `https` dei servizi previsti. Un servizio nuovo si aggiunge in tre punti: CSP in `index.html`, elenco in `foto.js`, ponte Android in `MainActivity.java`.
- Meglio nessuna foto che la foto sbagliata: un risultato si usa in automatico solo se nome e marca corrispondono.

## 5. Interfaccia
- Prima il telefono: ogni schermata si prova a **320, 390, 768, 1280 px** e a **812×375** (orizzontale).
- Mai scorrimento orizzontale, mai pulsanti fuori schermo, mai testo coperto. Bersagli da almeno 44 px.
- Provare con dati scomodi: nomi da 80 caratteri, marche lunghe, 99 pezzi, liste vuote e piene, tipo sconosciuto.
- Ogni finestra ha un nome, prende il fuoco, lo trattiene e lo restituisce. Contrasto del testo almeno 4,5:1.
- L'azione principale resta raggiungibile anche nei moduli lunghi.

## 6. Sicurezza e riservatezza
- Nessun segreto nel repository. La chiave `publishable` è pubblica per natura: la protezione sta in token, cifratura e funzioni del database.
- CSP stretta: si aprono solo gli indirizzi necessari.
- Dire all'utente cosa esce dal dispositivo e verso chi.
- Funzioni `security definer`: `search_path` vuoto, controllo del token come prima cosa, limiti su dimensioni e quantità.

## 7. Review del codice
Non basta che i test passino. Rileggere tutto il diff chiedendosi:
1. Cosa succede con dati vecchi, mancanti, enormi, o da un'altra versione?
2. Cosa succede se la rete cade a metà, o l'utente chiude la finestra prima della risposta?
3. Chi altro usa la funzione che ho cambiato?
4. Ho aggiunto un file? È in `index.html`, in `sw.js` e nei test?
5. Quale test fallirebbe se qualcuno rompesse questa parte domani?

## 8. Rilascio
Versioni [SemVer](https://semver.org/lang/it/): correzione `x.y.Z`, funzione `x.Y.0`, cambiamento incompatibile `X.0.0`.

- [ ] `npm test`: logica, coerenza dei file, versione uguale ovunque
- [ ] `npm run test:ui`: tutti i flussi a tutte le dimensioni
- [ ] `npm run test:sync`: archivio vero (crea e cancella un frigo di prova)
- [ ] Schermate guardate una per una, non solo misurate
- [ ] Diff riletto per intero (punto 7)
- [ ] Versione aggiornata in `package.json`, `config.js`, `build.gradle`; voce in `CHANGELOG.md`
- [ ] Versione aggiornata mostrata e approvata, prima di ogni commit e push
- [ ] Commit, push, etichetta `vX.Y.Z`
- [ ] Il push su `main` pubblica da solo il sito (`sito.yml`): controllare che finisca bene, poi prova sul sito vero

**Se qualcosa non è verificato, non si pubblica**, oppure lo si scrive nel changelog.

## 9. Dopo il rilascio
- Aprire il sito pubblicato e ripetere il flusso principale.
- Se si rompe qualcosa: prima tornare alla versione precedente (`git revert` su `main`: il sito si ricompila da solo; una modifica fatta solo in `gh-pages` si perde al push seguente), poi cercare la causa.
- Ogni problema trovato dagli utenti diventa un test.

## APK Android
La chiave di firma deve essere **sempre la stessa**, altrimenti l'aggiornamento non si installa e per cambiare app bisogna disinstallare quella vecchia, perdendo i dati non condivisi. Va conservata fuori dal repository, con una copia di sicurezza. L'APK si crea solo sul PC che ha quella chiave.
