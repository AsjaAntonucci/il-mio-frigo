# Il mio frigo 4.0: piano dettagliato

> **Per chi esegue:** usare superpowers:executing-plans o superpowers:subagent-driven-development, un compito alla volta. Le caselle `- [ ]` segnano i progressi.

**Obiettivo:** pubblicare la prima versione con account, frigo condivisibile, dati su Supabase, aggiunta da fotocamera o a mano e interfaccia nuova.
**Architettura:** app React statica su GitHub Pages; Supabase per accesso, dati e permessi; due funzioni sul server. La 3.1 resta intatta in `app/` e si pubblica in `/v3/`.
**Strumenti:** React 19, TypeScript, Vite 8, Tailwind 4, shadcn/ui, TanStack Query 5, Zod 4, React Hook Form 7, React Router 8, zxing-wasm 3, Vitest 5, Playwright.
**Progetto:** [progetto-4.0.md](progetto-4.0.md), approvato il 2026-12-30. Vale insieme a questo piano.
**Fuori da questo piano:** AI (4.1) e app Android (4.2), ognuna con il suo piano.

## Vincoli validi per ogni compito
- **Nessun commit, push, tag o pubblicazione senza aver mostrato il risultato e ricevuto l'ok.** I compiti finiscono con le prove verdi; i punti di controllo A–E sono i momenti in cui si mostra e si chiede.
- Non modificare `app/`, `android/`, lo schema `frigo` e le funzioni `frigo_*`: sono la 3.1.
- Nessuna prova scrive sul database vero.
- Nessun segreto nel repository, che è pubblico. Nel sito solo l'indirizzo Supabase, la chiave pubblicabile e la chiave pubblica di Turnstile.
- Browser minimi: Chrome, Edge e Android 111, Safari 16.4, Firefox 128.
- Schermate da 320 px in su senza scorrimento laterale; aree da toccare di almeno 44 px; contrasto WCAG 2.2 AA.
- Testi in italiano secondo la sezione 7.2 del progetto. Testi di utenti e archivi mai come HTML.
- Date come `AAAA-MM-GG`, calcolate in UTC.
- Solo icone, nessuna foto. Blocchi shadcnblocks: solo gratuiti, installati con `npx shadcn add`, note di copyright lasciate.
- Versioni bloccate da `package-lock.json`. Se due librerie non vanno d'accordo, si usa l'ultima versione accettata da entrambe e lo si scrive nel diario.

## Casi a rischio
Non sono descritti nel progetto ma capiteranno. Ognuno ha una prova nel compito indicato.
1. **Un telefono ha già la 3.1 installata come app:** si aggiorna alla 4.0 da solo, senza perdere i prodotti locali. → 14 e 15
2. **L'email di conferma si apre su un altro dispositivo:** la conferma funziona lo stesso. → 6
3. **La sessione scade mentre la scheda è compilata:** dopo il nuovo accesso i dati scritti ci sono ancora. → 9
4. **Mezzanotte, ora legale, fine mese:** "Domani" non diventa mai "Oggi" per errore. → 2
5. **Nomi lunghissimi o con simboli, 300 prodotti:** l'elenco resta leggibile e fluido. → 7

## File
```
frontend/
  public/avvio.js              smista i vecchi link e i browser troppo vecchi, prima di React
  src/dominio/                 regole pure, senza rete né schermo
    date.ts codice.ts categorie.ts icone.ts articolo.ts ricette.ts importa31.ts
  src/dati/                    unico posto che parla con Supabase e con la copia locale
    supabase.ts sessione.tsx frigorifero.ts articoli.ts movimenti.ts spesa.ts cerca.ts archivio.ts copia.ts
  src/componenti/ui/           componenti shadcn
  src/componenti/              Guscio, Intestazione, RigaProdotto, IconaProdotto, Stato, Lettore
  src/schermate/               una cartella per sezione: accesso frigo aggiungi ricette spesa profilo
  src/sw.ts                    copia offline delle sole schermate
  e2e/                         flussi completi con Playwright
supabase/
  config.toml                  ambiente locale
  migrations/                  tabelle e funzioni della 4.0
  functions/_shared/           controllo di chi chiama, uguale per ogni funzione
  functions/cerca-prodotto/    codice a barre → dati
  functions/elimina-account/
test/permessi.test.js          permessi su PostgreSQL locale
tools/pubblica4.sh             4.0 all'indirizzo principale, 3.1 in /v3/
```

---

## Parte A — Fondamenta

### Compito 1: progetto `frontend/`
**File:** `frontend/package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `components.json`, `eslint.config.js`
**Produce:** comandi `npm run dev | build | test | lint | e2e` in `frontend/`; alias `@/` → `src/`; base `/il-mio-frigo/`.

- [x] Prova `src/main.test.tsx`: l'app si monta e mostra un `main`. Deve fallire.
- [x] Creare il progetto con Vite (modello `react-ts`), Tailwind tramite `@tailwindcss/vite`, `npx shadcn init`. TypeScript con `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- [x] Politica dei contenuti in `index.html`: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://voegoxlicsodsnzipdsz.supabase.co https://world.openfoodfacts.org https://world.openbeautyfacts.org https://world.openpetfoodfacts.org https://world.openproductsfacts.org; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'`. In sviluppo si aggiunge l'indirizzo locale tramite `vite.config.ts`.
- [x] `npm run build && npm test && npm run lint`: tutto verde. `npm test` nella radice: 34 su 34.

### Compito 2: regole pure
**File:** `src/dominio/date.ts`, `codice.ts`, `categorie.ts`, `icone.ts`, `articolo.ts` e le relative prove
**Produce:**
```ts
type DataIso = string                                             // AAAA-MM-GG
oggi(adesso?: Date): DataIso                                      // giorno locale
aggiungiGiorni(d: DataIso, n: number): DataIso
giorniTra(da: DataIso, a: DataIso): number
etichettaScadenza(scadenza: DataIso, oggi: DataIso): string
statoScadenza(scadenza: DataIso, oggi: DataIso): 'scaduto' | 'presto' | 'bene'   // presto: da 0 a 3 giorni
normalizzaCodice(testo: string): string | null                    // cifra di controllo; UPC-A → 13 cifre
doppiaLettura(): (codice: string) => string | null                // risponde alla seconda lettura uguale di fila
type Posto = 'frigo' | 'freezer' | 'dispensa'
type Categoria = keyof typeof CATEGORIE                           // le 56 della 3.1, stesse chiavi
indovinaCategoria(nome: string, tag?: string[]): Categoria
scadenzaTipica(c: Categoria, posto: Posto, oggi: DataIso): DataIso
iconaPer(nome: string, c: Categoria): ChiaveIcona
schemaArticolo                                                    // Zod
interface Articolo { id; codice: string|null; nome; marca; descrizione; categoria: Categoria; icona: ChiaveIcona|null;
  formato; quantita: number; posto: Posto; scadenza: DataIso; stimata: boolean; versione: number; creato_da: string|null; creato_il: string }
```
- [x] Prove:
```ts
expect(etichettaScadenza('2026-12-28','2026-12-30')).toBe('Scaduto da 2 giorni')
expect(etichettaScadenza('2026-12-29','2026-12-30')).toBe('Scaduto da 1 giorno')
expect(etichettaScadenza('2026-12-30','2026-12-30')).toBe('Oggi')
expect(etichettaScadenza('2026-12-31','2026-12-30')).toBe('Domani')
expect(etichettaScadenza('2027-01-13','2026-12-30')).toBe('Tra 14 giorni')
expect(etichettaScadenza('2027-03-12','2026-12-30')).toBe('12 mar 2027')
expect(giorniTra('2027-03-27','2027-03-29')).toBe(2)              // cambio dell'ora
expect(aggiungiGiorni('2028-02-28',1)).toBe('2028-02-29')
expect(oggi(new Date(2026,11,31,23,59))).toBe('2026-12-31')       // mezzanotte
expect(normalizzaCodice('8076800195057')).toBe('8076800195057')
expect(normalizzaCodice('8076800195058')).toBeNull()
expect(normalizzaCodice('036000291452')).toBe('0036000291452')
const l = doppiaLettura(); expect([l('A'), l('B'), l('B')]).toEqual([null, null, 'B'])
expect(iconaPer('Banane bio', 'frutta')).toBe('banane')
```
- [x] Prova di fedeltà: per 200 nomi presi dalle prove della 3.1, `indovinaCategoria` risponde come `Core.guessFood` di `app/js/core.js`.
- [x] `schemaArticolo`: nome 1–120 caratteri senza spazi ai lati, marca fino a 80, descrizione fino a 160, formato fino a 40, quantità intera 1–99, scadenza valida tra 2000 e 2100.
- [x] Realizzare e verificare con `npm test`.

### Compito 3: tabelle e permessi
**File:** `supabase/migrations/20270101000001_tabelle.sql`, `test/permessi.test.js`
**Produce:** le tabelle qui sotto. `privato` è uno schema non raggiungibile da fuori.
```sql
profilo      (utente uuid pk → auth.users on delete cascade, nome text 1..40)
frigorifero  (id uuid pk, nome text 1..40, creato_il timestamptz)
membro       (utente uuid pk → auth.users on delete cascade, frigorifero uuid → frigorifero on delete cascade,
              ruolo 'proprietario'|'membro', dal timestamptz)          -- utente pk = un solo frigo
articolo     (id uuid pk, frigorifero, codice, nome, marca, descrizione, categoria, icona, formato, quantita 1..99,
              posto, scadenza date, stimata bool, versione int, creato_da → auth.users on delete set null, creato_il)
movimento    (id uuid pk, frigorifero, esito 'consumato'|'buttato', quantita, quando date, articolo jsonb, creato_da)
spesa        (id uuid pk, frigorifero, nome text 1..80, categoria, comprata bool, creata_il)
catalogo     (codice text pk, trovato bool, nome, marca, categoria, formato, fonte, controllato_il)
privato.invito    (impronta text pk, frigorifero, creato_da, scade, usato_il)
privato.richieste (utente, minuto, quante)                             -- limite di frequenza
privato.mio_frigorifero() returns uuid                                 -- security definer, search_path vuoto
```
I limiti di lunghezza sono quelli di `schemaArticolo`, ripetuti come `check`. Un trigger aumenta `versione` a ogni modifica e impedisce di cambiare `frigorifero`, `creato_da`, `creato_il`. Massimo 1000 articoli e 300 voci di spesa per frigo.

| Tabella | Chi ha un account | Chi non ce l'ha |
|---|---|---|
| `profilo` | legge chi è nel suo frigo, modifica solo il proprio nome | niente |
| `frigorifero` | legge il suo, lo rinomina se proprietario | niente |
| `membro` | legge quelli del suo frigo | niente |
| `articolo`, `spesa` | tutto, solo nel suo frigo | niente |
| `movimento` | legge quelli del suo frigo | niente |
| `catalogo` | legge | niente |

- [x] Prova su PostgreSQL locale (stesso avvio di `test/archivio.test.js`, spostato in `test/pg-locale.js`), con un sostituto di `auth.users` e `auth.uid()`. Si caricano prima `schema.sql` e la migrazione R15, per provare la convivenza.
- [x] Per ogni tabella e per leggere, inserire, modificare ed eliminare, quattro persone: membro, estraneo, ex membro, visitatore. La prova genera i casi dalla tabella dei permessi qui sopra e fallisce se una tabella di `public` non è nell'elenco.
```js
a.equal((await estraneo.query('select * from articolo')).rowCount, 0)
await a.rejects(estraneo.query('insert into articolo (…, frigorifero) values (…, $1)', [frigoDiAnna]))
a.equal((await membro.query("update articolo set nome='x' where id=$1 and versione=99", [id])).rowCount, 0)
```
- [x] Prova: tutte le funzioni e tabelle della 3.1 rispondono come prima.
- [x] Realizzare; `npm run test:permessi` verde.

### Compito 4: funzioni del database
**File:** `supabase/migrations/20270101000002_funzioni.sql`, `test/permessi.test.js`
**Produce** (tutte `security definer`, `search_path` vuoto, solo per chi ha un account):
```sql
privato.nuovo_utente()                    -- trigger: alla conferma dell'email crea profilo, "Il mio frigo", ruolo proprietario
privato.dopo_uscita()                     -- trigger su membro: frigo senza persone → eliminato; senza proprietario → il più anziano
crea_invito() → {codice, scade}           -- solo proprietario; 64 caratteri casuali, si salva solo l'impronta; 24 ore
anteprima_invito(p_codice) → {esito, frigorifero, proprietario, miei_prodotti, porto_via boolean}
accetta_invito(p_codice, p_porta boolean) → {esito: 'ok'|'scaduto'|'pieno'|'gia_membro'|'troppi_prodotti'}
esci_dal_frigorifero() → {esito: 'ok'|'solo'}   -- poi crea un frigo vuoto; da soli non si esce
rimuovi_membro(p_utente)                  -- solo proprietario, non sé stesso; crea un frigo vuoto all'altro
registra_esito(p_id, p_articolo, p_esito, p_quantita) → {rimasti, registrati}
annulla_esito(p_movimento) → {articolo}
miei_dati() → json                        -- esportazione
```
`porto_via` vale vero solo se chi entra è solo nel proprio frigo: è l'unico caso in cui si può scegliere di portare i prodotti.
- [x] Prove:
  - due ingressi contemporanei con lo stesso invito: uno `ok`, uno `scaduto`; undicesima persona: `pieno`;
  - `p_porta = true` sposta articoli, spesa e movimenti; `false` elimina il vecchio frigo; se nel vecchio frigo ci sono altri, i loro prodotti restano;
  - esce il proprietario: ruolo al membro con `dal` più vecchio; l'ultimo elimina l'account: frigo e contenuto spariscono;
  - ex membro: nessuna lettura subito dopo la rimozione;
  - due persone consumano insieme l'ultima unità: un solo movimento, la seconda riceve `rimasti: 0`; stesso `p_id` ripetuto: un solo movimento;
  - `annulla_esito` ripristina quantità, posto e scadenza, anche se la riga era stata tolta;
  - utente eliminato: i suoi prodotti nel frigo condiviso restano, con `creato_da` vuoto.
- [x] Realizzare; `npm run test:permessi` verde.

> **Punto di controllo A.** Mostrare schema, tabella dei permessi e risultati. Nulla è applicato al database vero.

#### Diario della parte A (2026-12-30)
Scelte fatte lavorando, diverse dal piano o non scritte nel piano:
| Dove | Scelta | Perché |
|---|---|---|
| 1 | TypeScript 6.0 invece di 7.1 | `typescript-eslint` accetta solo versioni sotto la 6.1 |
| 1 | `components/ui` diventa `componenti/ui`; tolto il carattere Geist aggiunto da shadcn | cartelle del piano, caratteri del bozzetto |
| 2 | Il nome sceglie l'icona solo se la categoria è generica (Altro, Altra frutta, Altra verdura) | se hai scelto "Latte", "Cioccolato al latte" non deve cambiare icona |
| 2 | I limiti contano i caratteri come il database; a capo e caratteri invisibili diventano spazi | una emoji vale 1, non 2 |
| 3 | Autore, date, versione e frigo protetti dai permessi sulle colonne, non da un trigger | più semplice, e l'ingresso in un altro frigo può spostare i prodotti |
| 4 | Chi è solo nel frigo non può uscire: risposta `solo` | uscire avrebbe eliminato tutti i prodotti. Per quello c'è l'eliminazione dell'account |
| 4 | Nuova risposta `troppi_prodotti` entrando in un frigo | insieme si supererebbero i 1000 prodotti o le 300 voci di spesa |
| 4 | Massimo 10 inviti aperti e ultimi 5000 movimenti per frigo | un account non può riempire il database gratuito |
| 4 | `registra_esito` risponde anche `registrati` | il telefono sa se l'unità l'ha già presa un altro |

---

## Parte B — Interfaccia e accesso

### Compito 5: stile e struttura
**Riferimento:** [bozzetto scelto](bozzetti/c-scelto.html), colori e caratteri di A sui ripiani di B.
**File:** `src/index.css`, `src/componenti/{Guscio,Intestazione,Bottone,BarraAzioni,Ripiano,RigaProdotto,IconaProdotto,Stato}.tsx`, `src/componenti/icone/`
**Produce:**
```ts
<Guscio>                      // navigazione in basso sotto 768 px, a sinistra da 768 px in su
<Intestazione titolo stato? />
<Bottone tipo='conferma'|'modifica'|'annulla'|'elimina'|'neutro' />   // unico modo di fare un pulsante; tipo obbligatorio
<BarraAzioni>                 // fissa in basso; ordina da sola: annulla, neutro, elimina | modifica, conferma
<IconaProdotto nome categoria icona? misura={40|56|'ripiano'} />            // decorativa: aria-hidden
<Ripiano stato='scaduto'|'presto'|'bene' articoli oggi onApri />   // riceve tutti i prodotti, prende e ordina i suoi; prodotti in piedi, cartellino con la scadenza sul bordo
<Elenco><RigaProdotto articolo oggi (onApri | selezione={scelto,onCambia,impedita?}) /></Elenco>   // ricette, spesa
<Stato tipo="caricamento"|"vuoto"|"errore"|"senza-rete" titolo testo azione? />
```
- [x] Portare i valori del bozzetto scelto (colori, caratteri, spazi, raggi) nelle variabili di shadcn. Caratteri serviti dal sito, non da terzi.
- [x] Prova sui colori: ogni coppia testo e sfondo definita nelle variabili supera 4,5:1.
- [x] Prova: ordine della navigazione sempre Frigo, Ricette, Aggiungi, Spesa, Profilo; la voce attiva ha `aria-current="page"`.
- [x] Prova sui pulsanti: `BarraAzioni` mette "conferma" per ultimo a destra e "annulla" per primo a sinistra, in qualunque ordine arrivino; ogni tipo ha il colore della tabella 7.2 del progetto.
- [x] Regola di lint: fuori da `src/componenti/` non si usa `<button>` né il pulsante di shadcn, solo `<Bottone>`.
- [x] Prova Playwright: in tutte le schermate con barra l'ultimo pulsante sta nello stesso punto, a ogni dimensione.
- [x] Prova: ogni categoria ha un'icona e nessuna icona è orfana.
- [x] Prove Playwright a 320, 390, 768, 1280, 1728 px e 812×375: nessuno scorrimento laterale, aree da toccare ≥ 44 px, nessuna segnalazione seria di axe.

#### Diario del compito 5 (2026-12-30)
| Scelta | Perché |
|---|---|
| React Router installato qui, con indirizzi `#/…` | il menu ne ha bisogno; GitHub Pages serve un solo file |
| `BarraAzioni` va messa per ultima nella schermata o nel modulo e accetta solo `<Bottone>`: altrimenti dà errore | così ordine e posti non dipendono da chi la usa |
| Se nella barra c'è "Annulla", su telefono il menu si nasconde da solo | nessuna schermata deve ricordarsene |
| Con quattro pulsanti la barra va su due righe: Buttato e Modifica sopra, Chiudi e Consumato sotto | stesse due colonne del bozzetto. **Compito 11:** riusarla anche nella finestra del dettaglio |
| L'azione di `Stato` ("Riprova") finisce nella barra ed è verde | stesso posto di ogni altra azione principale |
| Contorno del fuoco bianco nel menu | il viola del bozzetto lì aveva solo 2,4:1 |
| Se nome e scadenza non stanno affiancati, la scadenza va sotto; marche lunghissime accorciate a due righe | a 320 px il nome si schiacciava |
| `npm run campionario`: i componenti con dati finti, usati anche dalle prove nel browser | non entra mai nell'app pubblicata, e una prova lo controlla |
| Le prove nel browser usano Edge su Windows | è già installato, nessun programma da scaricare |

### Compito 6: account
**File:** `src/dati/supabase.ts`, `src/dati/sessione.tsx`, `src/schermate/accesso/*`, `supabase/config.jsonc`, `supabase/templates/*.html`
**Produce:** `useSessione(): { stato: 'attesa'|'fuori'|'dentro'; utente: { id, email, nome } | null }`; percorsi `#/accedi`, `#/iscriviti`, `#/recupera`, `#/conferma`, `#/nuova-password`.
- [x] Le email portano a `#/conferma?token_hash=…` o `#/nuova-password?token_hash=…`; la pagina mostra il pulsante "Conferma email" e solo al tocco chiama `verifyOtp`. Così funziona da un altro dispositivo e i filtri antispam che aprono i link non consumano il codice.
- [x] Prove Playwright sull'ambiente Supabase locale, con le email lette da Mailpit:
  - iscrizione, conferma **in un altro browser**, accesso, frigo vuoto;
  - recupero password, vecchia password rifiutata;
  - iscrizione con email già presente: stesso messaggio di una nuova;
  - password di 9 caratteri: "Usa almeno 10 caratteri" accanto al campo;
  - uscita: sessione e copia locale cancellate; "Esci da tutti i dispositivi" chiude anche l'altro browser.
- [x] Turnstile su iscrizione, accesso e recupero, con le chiavi di prova pubbliche in locale. Se non si carica, messaggio con "Riprova".

#### Diario del compito 6 (2026-12-30)
| Scelta | Perché |
|---|---|
| Il codice dell'email sta dopo il `#` | quella parte dell'indirizzo non arriva mai ai registri di GitHub Pages |
| Nuova password: prima si scrive, poi un solo tocco usa il codice, salva ed esce dagli altri dispositivi | chi conosceva la vecchia password non resta dentro; se la nuova viene rifiutata si riprova senza un'altra email |
| Dopo la nuova password si entra subito nel frigo | l'email ha già dimostrato chi è |
| `sms.enable_confirmations: true` anche se gli SMS non si usano | **trovato dalle prove:** se è spento, il server risponde "utente già iscritto" e svela chi ha un account |
| L'app nasconde anche il limite di email e "utente già iscritto" | seconda difesa per lo stesso motivo |
| L'uscita cancella solo le chiavi `frigo4.` | la 3.1 usa lo stesso sito: `frigo-v1` non si tocca |
| "Esci" funziona senza rete; "Esci da tutti" no, e lo dice | dagli altri dispositivi può farci uscire solo il server |
| Gli altri dispositivi si accorgono dell'uscita all'apertura o al ritorno sull'app | il gettone già rilasciato resta valido sul server al massimo un'ora: è un limite di Supabase |
| Schermate di accesso senza menu; su computer i pulsanti subito sotto il modulo | in fondo alla finestra erano a 500 px dai campi |
| `.env` ha i valori locali, `.env.production` quelli veri | le prove non possono raggiungere il database vero, e una prova lo controlla |

**Per i compiti seguenti**
- 7: il programma pesa 620 KB (181 compressi). Misurare prima di dividerlo in parti.
- 9: dopo un nuovo accesso si torna già alla pagina di prima; restano da conservare i dati della scheda.
- 13: il nome sta in `profilo.nome` e nei dati dell'account: quando cambia vanno aggiornati tutti e due.
- 14: aprendo l'app senza rete e con il gettone scaduto Supabase dice "nessuna sessione", ma la chiave `frigo4.sessione` c'è ancora: in quel caso si mostra la copia, non Accedi.

### Compito 7: elenco del frigo
**File:** `src/dati/articoli.ts`, `src/schermate/frigo/Elenco.tsx`
**Produce:** `useArticoli(): { articoli: Articolo[]; stato; aggiornatoIl }`, `salvaArticolo(a, versione?): Promise<{esito:'ok'}|{esito:'conflitto', attuale: Articolo}|{esito:'eliminato'}>`; se la scrittura non riesce lancia `ErroreDati`.
- [x] Tre `<Ripiano>`: Scaduti, Scade presto (0–3 giorni), Più avanti; dentro, per scadenza e poi per nome. Filtri Tutto, Frigo, Freezer, Dispensa e ricerca restano nell'indirizzo, quindi sopravvivono al ritorno.
- [x] Aggiornamento al ritorno sull'app e ogni 60 secondi se è visibile.
- [x] Prove: 300 prodotti, primo elenco entro 1 secondo con processore rallentato 4 volte; nome di 120 caratteri senza spazi; nome `<img src=x onerror=alert(1)>` mostrato come testo; frigo vuoto con "Aggiungi il primo prodotto"; errore di rete con "Riprova".

#### Diario del compito 7 (2026-12-30)
| Scelta | Perché |
|---|---|
| Esito in più, `eliminato` | se un'altra persona ha tolto il prodotto non lo si ricrea di nascosto |
| Un salvataggio ripetuto dopo una risposta persa è "ok", non un conflitto | si confrontano i valori: se sono già quelli, non c'è niente da decidere |
| In lettura si controllano i tipi, non i limiti; categoria sconosciuta → "Altro" | un prodotto insolito non deve impedire di aprire il frigo |
| Il testo cercato va nell'indirizzo dopo 0,3 secondi | Safari blocca chi cambia l'indirizzo a ogni lettera |
| Se l'aggiornamento non riesce l'elenco resta, con "Aggiornato alle 18:20" | meglio dati di poco fa che una schermata vuota |
| Con un filtro attivo "Scade presto" vuoto non si mostra | "Niente nei prossimi 3 giorni" sembrerebbe riferito a tutto il frigo |
| Dopo "Esci" il nuovo accesso apre il Frigo | **trovato dalle prove:** si finiva su Profilo |
| Schermata del prodotto di sola lettura con "Chiudi" | serve a provare il ritorno all'elenco; Modifica arriva con il 9, Consumato e Buttato con l'11 |
| Programma non diviso in parti | 300 prodotti con processore rallentato 4 volte: circa mezzo secondo (mediana di 5, rete locale). Pesa 710 KB |
| `npm run test:dati`: lettura e salvataggio sul database locale vero; `npm run prova`: riempie un frigo di prova | servono Docker e `npx supabase start` |

**Per i compiti seguenti**
- 9: il progetto vuole "Modificato da Anna", ma `articolo` non registra chi ha fatto l'ultima modifica. Aggiungere la colonna `modificato_da` prima di applicare le migrazioni al progetto vero.
- 9: modificando un prodotto con categoria sconosciuta non si deve salvare "Altro" al suo posto.

> **Punto di controllo B.** Mostrare l'app che gira in locale: accesso ed elenco a tutte le dimensioni.

---

## Parte C — Aggiungere prodotti

### Compito 8: ricerca per codice
**File:** `supabase/functions/cerca-prodotto/{index,gestisci}.ts`, `supabase/functions/_shared/utente.ts`, `supabase/migrations/20270101000003_catalogo.sql`, `src/dati/{cerca,archivio}.ts`
**Produce:**
```ts
type Trovato = { nome; marca; categoria: Categoria; formato; posto: Posto; fonte: 'catalogo'|'openfoodfacts' }
cercaProdotto(codice): Promise<{esito:'trovato', prodotto: Trovato} | {esito:'sconosciuto'} | {esito:'non_raggiungibile'}>
```
- [x] La funzione verifica l'utente, accetta solo codici validi, massimo 30 richieste al minuto per utente. Ordine: catalogo, poi Open Food Facts con `product_type=all`. Attesa massima 8 secondi. "Sconosciuto" vale 14 giorni, un prodotto trovato 180.
- [x] Se Open Food Facts risponde 429 o 503, il telefono interroga direttamente l'archivio; quel risultato non entra nel catalogo.
- [x] Prove con rete simulata: trovato, sconosciuto, lento, 429 con ripiego, risposta malformata, senza accesso (401), codice errato (400), prodotto di igiene. Errori di rete mai salvati come "sconosciuto".

#### Diario del compito 8 (2026-12-30)
| Scelta | Perché |
|---|---|
| La lettura dell'archivio sta in `src/dati/archivio.ts`, non in `_shared/off.ts` | la usano sia il server sia il telefono: una sola versione, stesse categorie |
| La risposta e il catalogo hanno anche `posto` | che un prodotto è surgelato lo dice l'archivio, non sempre il nome |
| "Sconosciuto" solo se l'archivio risponde di non averlo, o se il prodotto non ha nome | una pagina di errore o una risposta tagliata sono guasti e non si salvano |
| Un prodotto dell'archivio igiene, casa o animali non diventa mai un cibo | "Crema alle mandorle" finiva tra gli snack |
| Dato più vecchio di 180 giorni e archivio fermo: vale il dato vecchio | meglio di niente; alla ricerca dopo si riprova |
| Il server aspetta l'archivio 6 secondi, l'app 8 in tutto | gli 8 secondi comprendono anche accesso e ripiego dal telefono |
| Chi chiama si verifica nella funzione (`verify_jwt: false`) | le chiavi nuove di Supabase non sono JWT; così non passa nemmeno chi è uscito o ha eliminato l'account |
| Si contano anche le richieste sbagliate | altrimenti il limite si aggira |
| Le etichette della bilancia (codici che iniziano per 2) non si cercano | cambiano a ogni pesata |

**Per i compiti seguenti**
- 9: mostrare la fonte "Open Food Facts" quando i dati arrivano dalla ricerca: lo chiede la licenza.
- 9: `cercaProdotto` risponde sempre entro 8 secondi, ma "Scrivi a mano" deve restare disponibile anche durante l'attesa.
- 16: alla pubblicazione provare una ricerca vera: la funzione usa file di `frontend/src/`, che in locale funzionano e sul progetto vero non sono ancora stati provati. Nel progetto vero `ORIGINI` non serve: senza, vale solo il sito pubblicato.

### Compito 9: scheda del prodotto
> **Sostituito** da [piano-restyling.md](piano-restyling.md), compiti G9 e G11: fatto. Le caselle qui sotto non si seguono più.
**File:** `src/schermate/aggiungi/Scheda.tsx`, `src/dati/bozza.ts`
**Produce:** `<Scheda iniziale origine={'codice'|'mano'|'modifica'} onSalvato />`; percorsi `#/aggiungi/scheda`, `#/prodotto/:id/modifica`.
- [ ] Campi nell'ordine del progetto. Scrivendo il nome si aggiornano categoria, icona, posto e data, finché l'utente non li cambia a mano. Data non toccata: `stimata = true` e scritta "Data stimata: controlla sulla confezione".
- [ ] `id` creato all'apertura della scheda: ripetere il salvataggio non crea doppioni.
- [ ] La bozza resta in `sessionStorage` finché si salva o si annulla.
- [ ] Prove: doppio tocco su "Salva prodotto", un solo articolo; rete persa e poi "Riprova", un solo articolo; **sessione scaduta, nuovo accesso, scheda ancora compilata**; stesso codice e stessa scadenza, proposta "Porta a 2"; conflitto, "Modificato da Anna" con i valori nuovi; errori accanto ai campi e primo campo errato a fuoco.

### Compito 10: fotocamera
> **Sostituito** da [piano-restyling.md](piano-restyling.md), compiti G10 e G12: fatto. Le caselle qui sotto non si seguono più.
**File:** `src/componenti/Lettore.tsx`, `src/schermate/aggiungi/Aggiungi.tsx`
**Produce:** `<Lettore onCodice(codice) onErrore('negata'|'assente'|'occupata') />`; percorso `#/aggiungi`.
- [ ] Fotocamera posteriore, `zxing-wasm` servito dal sito e caricato solo qui; formati EAN-13, EAN-8, UPC-A; `normalizzaCodice` e poi `doppiaLettura`. Spegnere la fotocamera quando si esce o l'app va in secondo piano.
- [ ] "Scrivi a mano" sempre visibile; dopo 15 secondi "Scrivi il numero sotto le barre". Torcia solo se il dispositivo la offre. Codice letto: vibrazione breve e annuncio al lettore di schermo.
- [ ] Prove Playwright con un video finto di un codice a barre: dalla lettura alla scheda compilata; codice con cifra errata ignorato; permesso negato, spiegazione e scheda a mano; dopo il salvataggio "Scansiona il prossimo" riapre la fotocamera; uscendo, nessuna traccia video attiva.

> **Punto di controllo C.** Mostrare l'aggiunta completa. Serve la tua prova su un iPhone e un Android veri.

---

## Parte D — Uso quotidiano

### Compito 11: consumare, buttare, avvisi, sprechi
> **Sostituito** da [piano-restyling.md](piano-restyling.md), compiti G13 e G16: fatto. Le caselle qui sotto non si seguono più.
**File:** `src/dati/movimenti.ts`, `src/schermate/frigo/{Dettaglio,Avvisi}.tsx`, `src/schermate/profilo/Sprechi.tsx`
- [ ] Dettaglio con dati, chi l'ha aggiunto, consiglio d'uso della 3.1, "Consumato", "Buttato", "Modifica". Con quantità maggiore di 1 si sceglie quante. "Ripristina" per 8 secondi.
- [ ] Avviso all'apertura per ciò che scade a 3 giorni, 1 giorno, oggi, e per gli scaduti: una volta per soglia, per persona e dispositivo.
- [ ] Sprechi: mese corrente e mese precedente, consumati, buttati, categorie più buttate.
- [ ] Prove: 1 di 3 consumato; ripristina; avviso mostrato una sola volta; mese senza dati.

### Compito 12: spesa e ricette incluse
> **Sostituito** da [piano-restyling.md](piano-restyling.md), compiti G14 e G15: fatto. Le caselle qui sotto non si seguono più.
**File:** `src/dati/spesa.ts`, `src/schermate/spesa/Spesa.tsx`, `src/dominio/ricette.ts`, `src/schermate/ricette/*`
**Produce:** `classificaRicette(ricette, articoli, oggi): { ricetta, usa: Articolo[], mancano: Categoria[] }[]`.
- [ ] Spesa: aggiungi, spunta, "Togli i comprati" con "Ripristina"; nome già presente non si ripete.
- [ ] Ricette della 3.1 portate senza cambiare i testi, ordinate per ciò che scade prima, scaduti esclusi. Dalla ricetta si mandano gli ingredienti mancanti alla spesa.
- [ ] Prova di fedeltà: stesso ordine di `Core.rankRecipes` su 20 frighi di esempio.

### Compito 13: condivisione e profilo
> La pagina Profilo c'è già, con nome, email, categorie, sprechi, fonti e licenze, uscita (piano-restyling, G16). Restano le voci su frigo condiviso, dati e account.
**File:** `src/dati/frigorifero.ts`, `src/schermate/profilo/*`, `src/schermate/accesso/Invito.tsx`, `supabase/functions/elimina-account/index.ts`
**Produce:** percorso `#/invito/:codice`.
- [x] Profilo: nome, nome del frigo, persone, "Invita una persona" (link, QR, condividi), "Esci dal frigo", Sprechi, "Scarica i miei dati", cambio password, uscita, "Elimina account", fonti e licenze.
- [x] L'invito aperto senza account sopravvive all'iscrizione sullo stesso dispositivo.
- [x] `elimina-account` richiede un accesso con password fatto da meno di 5 minuti.
- [x] Prove con tre account in browser separati: invito, ingresso portando i prodotti e senza portarli, rimozione, passaggio del ruolo; invito scaduto o già usato con spiegazione; eliminazione dell'account e accesso rifiutato dopo.

> **Punto di controllo D.** Mostrare tutti i flussi con due account.

#### Diario del compito 13 (2026-12-31)
| Scelta | Perché |
|---|---|
| Entrando in un altro frigo la scelta di partenza è "Porta con me"; `p_porta = false` parte solo se si è toccato "Elimina" | nel dubbio non si elimina: se intanto gli altri escono dal vecchio frigo, i prodotti si salvano |
| L'invito aperto senza account resta in `localStorage` per 24 ore e si cancella aprendolo o con "Esci" | la conferma dell'email si apre quasi sempre in un'altra scheda |
| Un invito già usato risponde "Sei già in questo frigo" a chi c'è dentro, "non vale più" a tutti gli altri | chi riapre il link non deve pensare di aver sbagliato |
| Al massimo 10 inviti **ancora buoni** per frigo: quelli usati non contano | altrimenti dieci ingressi facevano scadere un invito appena mandato |
| Codice QR con `uqr` (MIT), scaricata solo aprendo "Invita una persona" | funziona senza servizi esterni: il link d'invito non esce dall'app |
| Per cambiare password serve quella attuale; poi gli altri dispositivi escono | chi trova un telefono aperto non deve poter prendere l'account |
| `elimina-account` guarda `amr` nel gettone: metodo `password`, meno di 5 minuti | rinnovare il gettone o entrare da un'email non basta |
| `rimuovi_membro` risponde `non_c_e` se la persona non è in questo frigo | prima si leggeva "rimosso" anche quando non era vero. Non dice se quella persona esista altrove |
| La versione di un prodotto cambia solo se cambia un suo dato | eliminare un account faceva comparire conflitti falsi agli altri |
| Se da un'altra scheda entra un'altra persona, le schermate aperte ricominciano | una finestra "Esci dal frigo" della prima avrebbe agito per la seconda |

**Per i compiti seguenti**
- 14: con un frigo cambiato la copia offline va rifatta, come le letture (`cambiatoFrigo`).
- 16: la pagina Privacy deve dire che i registri tecnici di Supabase conservano l'email per qualche tempo anche dopo l'eliminazione dell'account.
- 16: provare su un iPhone vero "Condividi", il codice QR e "Scarica i miei dati".
- Minori rimandati: "Link copiato." può restare dietro i pulsanti con il telefono in orizzontale; dopo "Rimuovi" ed "Esci dal frigo" il fuoco della tastiera si perde; due caselle "Mostra la password" con lo stesso nome; se l'account è eliminato ma la risposta si perde due volte, riprovando si legge "Password non corretta"; una condivisione che non risponde blocca "Copia il link"; la bozza di un prodotto sopravvive al cambio di frigo; chi viene rimosso trova un frigo vuoto senza spiegazione; nei movimenti resta l'identificativo, senza nome né email, di chi ha eliminato l'account.

---

## Parte E — Passaggio dalla 3.1 e pubblicazione

### Compito 14: copia offline
**File:** `src/sw.ts`, `src/dati/copia.ts`
**Produce:** `salvaCopia(utente, dati)`, `leggiCopia(utente)`, `cancellaCopia()` su IndexedDB `frigo4`.
- [x] Il file pubblicato si chiama `sw.js`, **lo stesso indirizzo della 3.1**: solo così i telefoni già installati si aggiornano. Conserva soltanto le schermate, in memorie con prefisso `casa4-`; mai le risposte di Supabase. Ignora ogni indirizzo sotto `/v3/` e non elimina memorie `frigo-`.
- [x] Versione nuova pronta: avviso "È disponibile una versione nuova" con "Aggiorna", mai un ricaricamento mentre una scheda è aperta.
- [x] Prove: senza rete l'elenco si vede con "Aggiornato alle 18:20" e i pulsanti di modifica disattivati con il motivo; un altro account sullo stesso dispositivo non vede la copia del primo.

#### Diario del compito 14 (2026-12-31)
| Scelta | Perché |
|---|---|
| La copia sta in `localStorage`, non in IndexedDB | all'uscita si cancella subito e per certo, anche chiudendo l'app un attimo dopo; mille prodotti ci stanno |
| Si copiano solo prodotti, spesa e categorie | meno dati sul dispositivo: persone e prodotti buttati si vedono quando torna la rete |
| Si copia solo ciò che il server ha confermato, con la sua ora; una spunta non cambia quell'ora | altrimenti i dati di ieri sembrerebbero di oggi |
| La spesa si legge appena si entra, anche senza aprirla | al negozio, senza segnale, deve esserci |
| Accesso scaduto e niente rete: si resta dentro e si vede la copia; se il server rifiuta l'accesso si esce | l'accesso dura un'ora: al negozio è quasi sempre scaduto |
| Quando torna la rete si azzera `lastRefreshFailure`, un campo interno di Supabase | senza, per un minuto l'app non riusciva né a leggere né a salvare. Una prova si accorge se il campo cambia nome |
| "Esci" senza rete chiede conferma, poi è immediato e chiude anche le altre schede | senza rete non si può rientrare |
| I pulsanti si spengono solo quando il dispositivo dice di non avere rete | con una rete che non risponde si prova, si legge l'errore e niente si perde |
| Prima di aggiungere una voce alla spesa si rilegge la lista, se quella che si vede è una copia | una voce tolta da altri risultava aggiunta, e si perdeva |
| `sw.js` scarica i file con la versione in fondo all'indirizzo, e si ferma se la pagina non è della stessa versione | dopo una pubblicazione GitHub Pages può dare per qualche minuto file di prima |
| Dalla 3.1 si passa subito alla 4.0, senza avviso; tra due 4.0 si aspetta "Aggiorna" | chi arriva dalla 3.1 ha già davanti la pagina nuova |
| Aggiunti `manifest.webmanifest` e l'icona da 512 | mancavano: servono per installare l'app |
| `<meta name="text-scale">` in `index.html` | con il testo grande di Android Chrome ingrandiva solo alcune scritte; dal 146 ingrandisce tutta l'app insieme. Sui Chrome più vecchi resta com'era: si legge, ma non è uniforme |

**Per i compiti seguenti**
- 15: `avvio.js` e ogni file nuovo in `public/` si conservano da soli; la compilazione si ferma se la pagina cita un file del sito che non è conservato.
- Provato su un telefono virtuale (Android 14, Chrome 113): accesso, aggiunta, fotocamera accesa, installazione, modalità aereo ad app chiusa, versione nuova, orizzontale. In Chrome 113 con una finestra aperta il primo Indietro va perso e alla pagina non arriva niente: succede anche con un `<dialog>` da solo, quindi non si corregge da qui.
- 16: provare su un telefono vero l'apertura senza rete, l'avviso di versione nuova e il passaggio dalla 3.1 installata.
- Minori rimandati: chi apre `/v3/` dopo la 4.0 riceve la versione seguente senza dover toccare "Aggiorna" (la pagina aperta non si ricarica); i ripiani si spostano quando compare la riga "Senza rete"; se il pulsante che ha il fuoco si spegne, il fuoco della tastiera si perde.

### Compito 15: dati della 3.1 e `/v3/`
**File:** `src/dominio/importa31.ts`, `src/dati/copia31.ts`, `src/schermate/accesso/Importa.tsx`, `supabase/migrations/20270101000005_copia31.sql`, `public/avvio.js`, `tools/pubblica4.sh`
**Produce:** `leggi31(salvato: string|null, oggi: DataIso): Dati31|null`, `copia31(d: Dati31): Promise<{prodotti, spesa, movimenti}>`, funzione del database `copia_31`.
- [x] La copia la fa il database, tutta o niente. `privato.copiato31` ricorda i numeri della 3.1: ripetere non crea doppioni e non fa tornare ciò che si è già consumato. `frigo-v1` si legge soltanto. (2026-12-31)
- [x] Due telefoni collegati nella 3.1 che poi dividono il frigo nella 4.0: `accetta_invito` toglie i doppioni. (2026-12-31)
- [x] La domanda compare una volta per dispositivo; poi la copia si fa da Profilo, "Copia i prodotti della 3.1". (2026-12-31)
- [x] Migrazioni 5 e 6 applicate al progetto vero (2027-01-01): da qui in poi non si modificano. Per tornare indietro dalla 5: `drop function public.copia_31(jsonb, jsonb, jsonb);`, rimettere `accetta_invito` com'è nella migrazione 2 (con `create or replace`), poi `drop table privato.copiato31;`. I prodotti già copiati restano. Dalla 6: `alter table public.movimento alter column quando set default current_date;` e `sprechi` com'è nella migrazione 4.
- [x] Migrazione 6: consumi e sprechi vanno nel giorno italiano. Il server usa l'ora di Greenwich, e dopo mezzanotte li segnava il giorno prima. (2027-01-01)
- Su Windows `test:permessi` e `test:archivio` girano in Docker, che va acceso prima: avviare PostgreSQL direttamente ha mandato il PC in schermo blu tre volte (30 e 31 dicembre 2026).
- [x] `avvio.js`: `#unisci=…` → `v3/#unisci=…`; browser sotto i minimi → pagina di spiegazione con link a `v3/`. (2026-12-31)
- [x] `pubblica4.sh <cartella>`: build della 4.0 nella radice, `app/` in `v3/`. `frigo.apk` sta solo nella radice, dove portano già i link della 3.1. Lo esegue `sito.yml` a ogni push su `main` (2026-12-31).
- **Anticipato su richiesta dell'utente:** la 4.0 va all'indirizzo principale prima dell'archivio nuovo. Finché `VITE_ACCOUNT` non è `si` la pagina di accesso lo dice e rimanda alla 3.1. Dal compito 14 si apre anche senza rete.
- [x] Prove: dati di esempio della 3.0 e della 3.1, dati rovinati, 500 prodotti, copia ripetuta; **telefono con la 3.1 installata**: aggiornamento, dati presenti, copia riuscita, `/v3/` ancora funzionante anche senza rete; link creato dal tablet che arriva a `/v3/` e si collega (archivio locale).

### Compito 16: verifica finale e pubblicazione
**File:** `src/schermate/profilo/Privacy.tsx`, `.github/workflows/{prove,salute}.yml`, `tools/copia-database.sh`, `README.md`, `CHANGELOG.md`, `docs/piano-modifiche.md`
- [x] Privacy: dati raccolti, dove stanno, chi li tratta, come scaricarli ed eliminarli. Si apre dal Profilo e da "Crea account". Testo controllato sul codice. (2027-01-01)
- [ ] Nome di chi gestisce i dati ed email di contatto: `VITE_TITOLARE` e `VITE_CONTATTO` in `frontend/.env.production`. Li dà l'utente, sono pubblici. Finché mancano la pagina rimanda alle segnalazioni su GitHub.
- [x] `prove.yml` esegue tutte le prove a ogni push. `salute.yml` controlla ogni giorno che sito e archivio rispondano. `copia-database.sh` salva fuori dal repository e toglie le copie più vecchie di 30 giorni. (2027-01-01)
- [x] Review di tutto il codice con `open-code-review-delegate` e dell'interfaccia con `unslop-anything`: niente di critico o alto. Better Design non è stato autorizzato, quindi non fatto. (2027-01-01)
- [x] Prove complete: `frontend` (unità, flussi, accessibilità), permessi, archivio, prove della 3.1. (2027-01-01)
- [x] Telefono virtuale (Android 14, Chrome 113): avviso delle scadenze, finestra e pagine in orizzontale, Privacy, app chiusa e riaperta. (2027-01-01)
- [x] Versione 4.0.0 e voce nel `CHANGELOG`. (2027-01-01)
- [ ] Migrazione 7 (inviti dopo una rimozione) da applicare al progetto vero, **prima** di pubblicare: il testo della finestra "Rimuovi" la dà per fatta. Per tornare indietro si rimette `rimuovi_membro` com'è nella migrazione 2, con `create or replace`.

#### Diario del compito 16 (2027-01-01)
| Scelta o scoperta | Perché |
|---|---|
| La copia fatta con lo strumento di Supabase non contiene il trigger sugli account: lo script lo aggiunge | senza, dopo un ripristino i nuovi iscritti non avrebbero un frigo |
| Prima di ripristinare si tolgono i permessi predefiniti ad `anon` e `authenticated` | la copia contiene i permessi dati, non quelli tolti |
| Chi entra da un'altra scheda svuota la memoria anche in questa | la lista della spesa della prima persona poteva rispondere alla seconda |
| "Decongelato" e "scongelato" non vanno più in freezer | proponeva una scadenza di tre mesi. Vale anche per `cerca-prodotto`: **va ripubblicata** |
| Dopo "Porta a N" la scheda lasciata a metà si cancella | lo stesso codice si riapriva con la scadenza di prima |
| La categoria creata dalla scheda porta con sé il suo posto, e non torna se si annulla | finiva in Frigo; una risposta lenta cancellava la data appena scritta |
| Due tocchi su "Metti nella spesa" valgono uno | creavano due voci |
| Con il telefono in orizzontale, nelle finestre i pulsanti stanno in fondo al contenuto. Nelle pagine restano fissi | coprivano "Quanti ne togli" |
| Rimuovere una persona annulla gli inviti del frigo non ancora usati | con un secondo invito poteva rientrare entro 24 ore |
| L'avviso delle scadenze si nasconde mentre si cerca | non c'entra con ciò che si cerca |
| Con il testo al 200% a 1280 px i filtri vanno sotto la ricerca e i disegni sulla porta spariscono | "Freezer" e "Dispensa" uscivano dallo schermo |

**Rimandato:**
- "Ripristina" non riesce se un altro frigo ha già un prodotto con lo stesso identificativo. Serve malizia. Ci vuole una migrazione nuova.
- Su schermi larghi il pulsante di una pagina corta è lontano dal messaggio a cui si riferisce.
- Ritocchi minori a testi e colori.

> **Punto di controllo E.** Mostrare tutto. **Solo dopo il tuo ok**, in quest'ordine:
> 1. copia del database vero e applicazione delle migrazioni (fatto: tutte e sei);
> 2. impostazioni di accesso in Supabase, a mano dall'elenco qui sotto. Le chiavi segrete le inserisci tu;
> 3. pubblicazione delle due funzioni;
> 4. commit, push, tag `v4.0.0`, sito;
> 5. controllo sul sito vero con un account di prova, della 3.1 in `/v3/` e del tablet.
>
> **Per tornare indietro:** in `tools/pubblica4.sh` si rimette la 3.1 nella radice e si fa push su `main`: ci pensa `sito.yml`. Un revert solo su `gh-pages` si perde al push seguente. Le tabelle nuove restano e non disturbano.

---

## Impostazioni di accesso da fare a mano nel progetto vero
Mai con `supabase config push`: manderebbe limiti larghi e chiavi di prova.

**Applicato il 2026-12-31:** le migrazioni `20270101000001`-`4` (da qui in poi non si modificano: ogni cambiamento va in un file nuovo) e le funzioni `cerca-prodotto` ed `elimina-account`, che leggono i file da GitHub al commit `a198945`.

- [x] Password minima 10 caratteri. (2026-12-31)
- [x] Conferma email accesa; **conferma telefono accesa** anche se gli SMS sono spenti, altrimenti si scopre chi è iscritto. (2026-12-31)
- [x] Durata dei collegamenti: un'ora. Doppia conferma per il cambio email. Accesso recente per il cambio password. (2026-12-31)
- [x] Indirizzo del sito `https://asjaantonucci.github.io/il-mio-frigo/`, con la barra finale: i modelli delle email ci attaccano `#/…`. (2026-12-31)
- [x] Modelli da `supabase/templates/`: conferma, recupero, avviso "password cambiata" (da accendere). (2026-12-31)
- [x] Email: una Gmail dedicata all'app, collegata in Authentication → Emails → SMTP Settings (`smtp.gmail.com`, porta 465, "password per le app" inserita dall'utente). Il servizio incluso in Supabase scrive solo ai membri del team. Collegata e provata con un'iscrizione vera il 2026-12-31: messaggio arrivato, account confermato dal sito, frigo creato.
- [ ] Authentication → Audit Logs: spegnere "Write audit logs to the database" e svuotare `auth.audit_log_entries`. Altrimenti l'email di chi elimina l'account resta nel database.
- **Turnstile: non si usa, per scelta dell'utente (2026-12-31).** Restano i limiti di Supabase e la conferma dell'email. Se arrivano iscrizioni finte si accende: prima la chiave pubblica in `frontend/.env.production` e la pubblicazione, poi quella segreta in Supabase. Nell'ordine inverso nessuno riesce ad accedere.
- [x] Ultimo passo: `VITE_ACCOUNT=si` in `frontend/.env.production` (2026-12-31). Se torna `no`, la pagina di accesso dice che gli account non sono attivi.
- [ ] Turnstile e limiti valgono per tutto il progetto Supabase. La 3.1 non usa account, quindi non ne risente (controllato in `app/js/`).

## Corrispondenza con il progetto
| Sezione | Compiti |
|---|---|
| 4.1 Accesso | 4, 6, 13 |
| 4.2 Frigo condiviso | 3, 4, 13 |
| 4.3 Aggiungere | 2, 9, 10 |
| 4.4 Dati del prodotto | 8 |
| 4.5 Icone | 2, 5 |
| 4.6 Consumare e buttare | 4, 11, 12 |
| 5 Architettura, database, sicurezza, limiti | 1, 3, 4, 14, 16 |
| 6 Convivenza con la 3.1 | 3, 14, 15 |
| 7 Interfaccia | 5 e tutte le schermate |
| 9 Prove | ogni compito, 16 |
| 4.7, 4.8, 4.9 AI | versione 4.1 |

## Cosa serve prima di iniziare
- Docker Desktop acceso su questo computer: serve all'ambiente Supabase locale dal compito 6. È installato.
- ~~La tua scelta tra i bozzetti~~: fatta, A con i ripiani di B.
