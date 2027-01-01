# Piano modifiche

Registro vivo: si aggiorna a ogni passo. Regole di lavoro in [best-practices.md](best-practices.md).
Stati: ⬜ da fare · 🔄 in corso · ✅ fatto e verificato · ⏸ rimandato (con il motivo)

## Ciclo di rilascio
1. Scrivere qui il piano: integrazioni, correzioni, funzioni nuove.
2. Realizzarlo.
3. Rileggere tutto il codice scritto e controllare l'integrazione con il resto (non solo i test).
4. Se tutti i flussi sono provati, nel codice e a schermo: aggiornare la versione e **mostrare il risultato**.
5. Solo dopo l'ok: commit, push, pubblicazione.

---

## Versione 4.0 — account, database, nuova interfaccia
Progetto: [progetto-4.0.md](progetto-4.0.md). Il vecchio tablet resta sulla 3.1.

| Passo | Stato |
|---|---|
| Progetto scritto | ✅ |
| Progetto approvato | ✅ |
| Piano dettagliato dei lavori: [piano-4.0.md](piano-4.0.md) | ✅ |
| 4.0: [bozzetti](bozzetti/index.html), scelto lo stile A con i ripiani di B | ✅ |
| 4.0, parte A: progetto React, regole pure, tabelle, permessi e funzioni, provati solo in locale | ✅ |
| 4.0, parte B: stile e struttura con pulsanti unici ✅, account ✅, elenco del frigo ✅ | ✅ |
| 4.0, parte C: ricerca per codice, scheda del prodotto, fotocamera, grafica rifatta | ✅ |
| 4.0, parte D: spesa, ricette, condivisione, account, uso senza rete | ✅ |
| 4.0, parte E: copia dalla 3.1, privacy, controlli automatici, copia dell'archivio | ✅ |
| 4.1: ricetta su richiesta e correzione con l'AI | ⬜ |
| 4.2: nuova app Android | ⬜ |

---

## Versione 3.1.0 — foto dei prodotti, tutti i telefoni, ogni tipo di prodotto

### A. Esito della review iniziale
Metodo: `open-code-review` in modalità delegata (regole di OCR, lettura fatta da Claude) su tutto il codice, più prove a schermo a 320, 390, 768, 1280 px e telefono in orizzontale. Escluse le librerie di terzi in `app/lib/`.

| # | Gravità | Dove | Problema | Stato |
|---|---|---|---|---|
| R1 | Alta | `app/style.css` | Telefono in orizzontale (812×375): la barra laterale è alta 543 px, **Scansiona non si raggiunge** | ✅ |
| R2 | Alta | `app/js/data.js` | Olio, farina, caffè, sale, surgelati, detersivi… finiscono in "Altro" con scadenza a 7 giorni; il gelato va in dispensa | ✅ |
| R3 | Alta | `app/js/app.js` | Una categoria sconosciuta (arrivata da un dispositivo più aggiornato) fa fallire l'apertura del modulo | ✅ |
| R4 | Media | `app/js/app.js` | Ricerca per codice limitata agli alimenti: igiene, casa e animali non si trovano | ✅ |
| R5 | Media | `app/js/app.js` | La foto c'è solo per i prodotti scansionati; a ogni ridisegno torna il disegno e la foto lampeggia | ✅ |
| R6 | Media | `app/style.css` | A 320 px il nome nella spesa finisce sotto il pulsante e la data nel modulo è tagliata | ✅ |
| R7 | Media | `app/style.css` | Su telefono i pulsanti in testa occupano tre righe: il primo prodotto è fuori schermo. Ricette sborda di 2 px | ✅ |
| R8 | Media | `app/js/app.js` | Nel modulo lungo "Aggiungi/Salva" scorre via: per salvare bisogna tornare in cima | ✅ |
| R9 | Media | `app/js/app.js` | Finestre senza nome accessibile, fuoco non spostato né trattenuto né restituito | ✅ |
| R10 | Media | `app/style.css` | Testo secondario su sfondo smalto sotto il contrasto 4,5:1 | ✅ |
| R11 | Media | `app/sw.js` | Senza internet le foto spariscono: non sono in memoria | ✅ |
| R12 | Media | `test/` | Nessuna prova automatica delle schermate; `node --test` scrive sempre sull'archivio vero | ✅ |
| R13 | Media | `app/js/app.js` | Dopo una modifica si torna sempre a "Tutto", perdendo il ripiano che si stava guardando | ✅ |
| R14 | Bassa | `tools/serve.js` | Il controllo sulla cartella accetta anche cartelle sorelle con lo stesso inizio di nome; immagini senza tipo | ✅ |
| R15 | Alta | `supabase/schema.sql` | `frigo_crea` è pubblica, senza limite di frequenza e con tetto di 200 frighi: chiunque può esaurirlo e bloccare i nuovi collegamenti | ✅ [migrazione](../supabase/migrazioni/README.md) applicata: 20 creazioni al giorno per rete, frighi mai usati tolti dopo 2 giorni, tetto a 2000 |
| R16 | Alta | `android/app/build.gradle` | L'APK è firmato con la chiave di debug del PC di chi lo crea: da un altro PC gli aggiornamenti non si installano | ⏸ serve la chiave originale |
| R17 | Bassa | `app/js/app.js` | Nel browser il tasto indietro esce dall'app invece di chiudere la finestra | ⏸ prossima versione |

### B. Funzioni nuove
| # | Cosa | Stato |
|---|---|---|
| F1 | Foto per **codice**: Open Food Facts e archivi gemelli (igiene, animali, altri prodotti) | ✅ |
| F2 | Foto per **nome e marca**: ricerca automatica, accettata solo se nome e marca corrispondono | ✅ |
| F3 | Foto curate per i freschi senza marca (mele, zucchine, uova…), con autori e licenze | ✅ |
| F4 | Nel modulo: anteprima, scelta tra più foto, "Nessuna foto" | ✅ |
| F5 | Foto anche in lista della spesa, avvisi, scheda, ingredienti già in casa nelle ricette | ✅ |
| F6 | "Aggiungi" accetta nome **o** numero del codice | ✅ |
| F7 | 14 tipi di prodotto nuovi con disegno, durata, posto e consiglio | ✅ |
| F8 | Foto disponibili anche senza internet dopo la prima volta | ✅ |

### C. Vincoli da non rompere
- WebView vecchie: niente `?.`, `??`, `grid`, `gap` nei flex.
- App Android 3.0 collegate allo stesso frigo: i dati nuovi devono restare leggibili (categorie nuove salvate nel catalogo con un ripiego).
- Il disegno resta sempre come riserva: nessuna foto trovata, rete assente, foto cancellata.
- Le foto trovate da sole restano su questo dispositivo: se viaggiassero nella sincronizzazione potrebbero sovrascrivere una modifica più utile fatta altrove.

### D. Verifiche prima del rilascio
| Verifica | Stato |
|---|---|
| Test della logica (`npm test`) | ✅ |
| Test delle schermate a tutte le dimensioni (`npm run test:ui`) | ✅ |
| Sincronizzazione con l'archivio vero (`npm run test:sync`) | ✅ |
| Ricerca foto con i servizi veri | ✅ |
| Controllo visivo delle schermate | ✅ |
| Rilettura del codice nuovo | ✅ |
| Aggiornamento dalla 3.0 già installata, senza perdere i prodotti | ✅ |
| Sito pubblicato e funzionante, anche senza internet | ✅ |

### E. Diario
- 2026-12-30 — Review iniziale e piano.
- 2026-12-30 — Realizzati R1–R14 e F1–F8. Rimandati R15, R16, R17.
- 2026-12-30 — Rilettura del codice nuovo: trovati e corretti la foto automatica che restava dopo un cambio di nome, una marca corta riconosciuta dentro un'altra parola ("Aia" in "Caiazzo"), "Avanzi" sostituito dal nome scritto, ricerche doppie per lo stesso prodotto, titolo su quattro righe sul tablet in verticale.
- 2026-12-30 — Prove prima del rilascio: logica 34 su 34, schermate superate a 320, 390, 768, 1280 px e telefono in orizzontale, sincronizzazione 2 su 2.
- 2026-12-30 — Pubblicata la 3.1.0 (tag `v3.1.0`). Sul sito: file identici a quelli provati, prodotto aggiunto per codice con la sua foto, tutte le sezioni aperte, avvio senza internet. Il passaggio dalla 3.0 conserva i prodotti; la versione nuova compare alla seconda apertura.
- 2026-12-30 — Regola nuova: prima di ogni commit e push si mostra la versione aggiornata e si aspetta l'ok.
- 2026-12-30 — R15: migrazione, ritorno indietro e 16 prove su un PostgreSQL locale (`npm run test:archivio`), comprese le richieste contemporanee e il flusso delle app 3.0 e 3.1.
- 2026-12-30 — R15 applicata all'archivio vero, dopo l'ok (prima: 0 frighi, funzione identica a `schema.sql`). Sincronizzazione vera 2 su 2, permessi invariati, l'indirizzo arriva al database e un `cf-connecting-ip` inventato viene respinto da Cloudflare (403). Il rifiuto al ventunesimo frigo è provato solo in locale.

### F. Non verificato in questa versione
- **App Android**: `MainActivity.java`, `Net.java` e `build.gradle` sono cambiati ma non compilati (manca l'SDK) né provati su un dispositivo. L'APK pubblicato resta il 3.0.
- **Fotocamera e telefoni veri**: scansione e schermate sono state provate in un browser simulato, non su Android o iPhone reali.
- **Better Design**: servizio non accessibile, quindi la grafica non ha avuto quella revisione.
