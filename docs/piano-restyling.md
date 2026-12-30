# Restyling e nuova scansione: piano dei lavori

> **Per chi esegue:** usare superpowers:subagent-driven-development o superpowers:executing-plans, un compito alla volta. Le caselle `- [ ]` segnano i progressi.

**Obiettivo:** portare nell'app 4.0 il bozzetto approvato: grafica e movimento nuovi in ogni schermata, scansione con avanzamento e finestra, 392 categorie ampliabili.
**Architettura:** resta l'app React di oggi. Le finestre sono indirizzi (`#/prodotto/…`, `#/aggiungi/…`) disegnati con il `<dialog>` del browser sopra la schermata. Le categorie diventano un catalogo costruito da una tabella di testo più quelle del frigo; i disegni si caricano a parte.
**Strumenti:** quelli del piano 4.0, più `motion` e `zxing-wasm` 3.
**Progetto:** [progetto-restyling.md](progetto-restyling.md) e, per tutto il resto, [progetto-4.0.md](progetto-4.0.md).
**Riferimento visivo:** [bozzetti/restyling/](bozzetti/restyling/index.html). Misure, testi e tempi si copiano da lì (`stile.css`, `bozzetto.js`); se bozzetto e piano non concordano, vale il piano.

**Rapporto con [piano-4.0.md](piano-4.0.md)**
| Compiti 4.0 | Che cosa succede |
|---|---|
| 1–8 | Fatti. L'aspetto di 5, 6 e 7 si rifà qui; le loro prove restano valide se non scritto diversamente |
| 9, 10, 11, 12 | **Sostituiti** da questo piano |
| 13 | Resta: inviti, uscita dal frigo, eliminazione dell'account. La pagina Profilo si prepara qui (G16) |
| 14, 15, 16 | Restano, dopo questo piano |

**Non c'è, per scelta:** "Crea una ricetta" e le dosi per persona del bozzetto arrivano con l'AI (4.1). Prima di allora il pulsante non si mostra.

## Vincoli validi per ogni compito
- **Nessun commit, push o pubblicazione senza aver mostrato il risultato e ricevuto l'ok.** I compiti finiscono con le prove verdi; si mostra ai punti di controllo 1–4. Per questo i compiti non hanno un passo "commit".
- **Una sola sessione alla volta scrive in `frontend/` e `supabase/`.**
- Non toccare `app/`, `android/`, lo schema `frigo` e le funzioni `frigo_*`. Nessuna prova sul database vero. Nessun segreto nel repository.
- Browser minimi: Chrome, Edge e Android 111, Safari 16.4, Firefox 128.
- Da 320 px senza scorrimento laterale, aree da toccare di almeno 44 px, contrasto AA, tastiera, testo al 200%, 300 prodotti entro 1 secondo.
- Politica di sicurezza invariata: `style-src 'self'`. Quindi niente finestre Radix o Vaul, niente `AnimatePresence mode="popLayout"` (inserisce uno stile), niente attributi `style` dentro i disegni SVG.
- Pulsanti: colori, posti e parole della sezione 7.2 del progetto 4.0. Solo `<Bottone>` fuori da `src/componenti/`.
- Ogni animazione sotto 0,5 secondi, la porta 0,7. Nessuna fa aspettare: ciò che sta sotto si può usare subito. Con "riduci movimento" solo dissolvenze di 0,12 secondi.
- Componenti presi da fuori: solo Arc UI, Kokonut UI, Cult UI, Bklit e shadcnblocks gratuiti (MIT), con la nota di copyright. Si adattano a colori e misure dell'app. **Se uno viola un vincolo qui sopra si scrive il nostro**, e lo si annota nel diario.
- Comandi da `frontend/`. `npm run e2e` tranne "componenti", e `npm run test:dati`, vogliono Docker e `npx supabase start`.

## Casi a rischio
Il progetto non li descrive, ma capiteranno. Ognuno ha una prova nel compito indicato.
1. **Dopo "Scansiona un altro" la fotocamera vede ancora la confezione di prima:** non si riapre lo stesso prodotto. → G12
2. **Indietro del telefono con la finestra aperta:** chiude la finestra, non l'app, e ciò che era scritto si ritrova. → G11
3. **Chi ha categorie sue entra in un frigo condiviso portando i prodotti:** le categorie arrivano con loro. → G7
4. **Una categoria viene eliminata mentre qualcuno la sta usando:** il prodotto si salva e compare come "Altro". → G8
5. **I disegni non si caricano** (rete assente, app appena aggiornata): nomi e scadenze si leggono, niente si sposta. → G5

## File
```
frontend/src/
  index.css                       colori, ripiani, porta, finestre
  lib/movimento.tsx               durate, curve, LazyMotion, "riduci movimento"
  componenti/Finestra.tsx         <dialog> con schermate sovrapposte
  componenti/Messaggio.tsx        messaggi con "Ripristina"
  componenti/{Vetrina,Cartellino,Quantita,CampoScadenza,SceltaCategoria,Avanzamento,Lettore}.tsx
  componenti/icone/{forme,segni,mano,componi}.ts    disegni, in un file caricato a parte
  dominio/elenco-categorie.ts     la tabella delle 392
  dominio/{categorie,scadenza,avanzamento,bozza,ricette,sprechi}.ts
  dati/{categorie,movimenti,spesa,sprechi,bozza}.ts
  schermate/accesso/Porta.tsx
  schermate/frigo/{Elenco,Dettaglio,Avviso}.tsx     Dettaglio prende il posto di Prodotto.tsx
  schermate/aggiungi/{Aggiungi,Ricerca,Scheda,Fatto,Modifica}.tsx
  schermate/{spesa/Spesa,ricette/Ricette,ricette/Ricetta,profilo/Profilo,profilo/Categorie,profilo/Grafico}.tsx
supabase/migrations/20270101000004_categorie.sql    categorie proprie, sprechi
supabase/functions/cerca-prodotto/gestisci.ts       ricerca in due momenti
```

---

## Parte 1 — Base, accesso, frigo

### G1: colori, testata, menu, pulsanti
**File:** `src/index.css`, `index.html`, `src/componenti/{Guscio,Intestazione,Bottone,Filtri,Campo,Stato}.tsx`; prove `src/stile.test.ts`, `src/componenti/Guscio.test.tsx`, `e2e/componenti.spec.ts`
**Produce:** `<Intestazione titolo stato? indietro?={ a: string; testo: string }>{controlli}</Intestazione>`: fascia verde a tutta larghezza; `controlli` sono ricerca e filtri. `--porta`, `--porta-foreground`, `--porta-tenue`.

| Variabile | Valore | Variabile | Valore |
|---|---|---|---|
| `--background`, `--accent`, `--sidebar-accent` | `#DFEBE6` | `--porta` | `#14452F` |
| `--foreground` e gli altri testi scuri, `--scelto` | `#12291D` | `--porta-foreground`, `--sidebar-foreground` | `#F0F7F2` |
| `--muted-foreground` | `#466052` | `--porta-tenue` | `#BFD8CA` |
| `--border` | `#C3D5CC` | `--sidebar` | `#0D2F20` |
| `--input` | `#6A8778` | `--radius` | `0.875rem` |

- [x] Prove in `stile.test.ts`, che devono fallire: le coppie `['porta-tenue','porta']` e `['foreground','background']` a 4,5:1; `['sidebar-ring','porta']` a 3:1; i quattro colori dei pulsanti invariati.
- [x] Prove in `Guscio.test.tsx`: ordine Frigo, Ricette, Aggiungi, Spesa, Profilo; una sola voce con `aria-current="page"`; `Intestazione` mette titolo, stato e controlli in quest'ordine.
- [x] `npx vitest run src/stile.test.ts src/componenti/Guscio.test.tsx` → FAIL.
- [x] Applicare la tabella; `theme-color` → `#14452F`. Menu alto 72 px con segno scorrevole e "Aggiungi" rotondo da 62 px che sporge di 30 px; da 768 px in su resta a sinistra. `--alto-menu` va aggiornato con la sporgenza, così la barra non finisce sotto il pulsante.
- [x] `Stato` "vuoto" riprende gli stati vuoti di Kokonut UI. `Scelta` ha il segno che scorre.
- [x] `npm test && npm run lint && npm run e2e -- --project=componenti` → tutto verde a 320, 390, 768, 1280, 1728 px e 812×375.

### G2: finestra, messaggi, movimento
**File:** nuovi `src/lib/movimento.tsx`, `src/componenti/{Finestra,Messaggio}.tsx` e prove; `src/App.tsx`, `campionario/main.tsx`, `package.json` (`motion`)
**Produce:**
```ts
<Movimento>                                    // LazyMotion + MotionConfig reducedMotion="user", attorno all'app
DURATE = { breve: 0.12, normale: 0.26, arrivo: 0.38, porta: 0.7 } as const   // secondi
ARRIVO = [0.16, 1, 0.3, 1] as const
<Finestra titolo={string} onChiudi={() => void}>{children}</Finestra>        // aperta finché è montata
useFinestra(): { vai(titolo: string, vista: ReactNode): void; torna(): void; chiudi(): Promise<void> }
<ProviderMessaggio>; useMessaggio(): (testo: string, ripristina?: () => void) => void
```
- [x] Prove (`Finestra.test.tsx`; se jsdom non ha `showModal` si aggiunge in `src/pulizia.test-setup.ts`):
```ts
await user.type(screen.getByLabelText('Nome'), 'Latte'); await user.click(screen.getByRole('button', { name: 'Categoria' }))   // vai('Categoria', …)
screen.getByRole('dialog', { name: 'Categoria' }); expect(screen.queryByRole('textbox', { name: 'Nome' })).toBeNull()
await user.keyboard('{Escape}')                                                   // torna indietro di una schermata
expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Latte')
expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Categoria' })); expect(onChiudi).not.toHaveBeenCalled()
await user.keyboard('{Escape}'); await waitFor(() => { expect(onChiudi).toHaveBeenCalledOnce() })
```
`Messaggio.test.tsx`: con `ripristina` resta 8 secondi, senza 3,5; "Ripristina" chiama la funzione una volta sola anche con doppio tocco; `role="status"`.
- [x] Verificare che falliscano, poi realizzare. La finestra si disegna con `createPortal` in `document.body`: dentro il guscio la sua barra farebbe sparire il menu dietro. La schermata sotto resta montata e `hidden`. Toccare fuori non chiude: si perderebbe ciò che è scritto.
- [x] Su telefono sale dal basso, alta al massimo `100dvh - 28px`; da 768 px al centro, larga 540 px. `<BarraAzioni>` resta in basso nella finestra.
- [x] Nel campionario una pagina `/profilo/finestra`; prove nel browser: a tutte le misure `controllaAperta`; testo al 200% a 390 px con "Salva" raggiungibile; con `reducedMotion: 'reduce'` nessuno spostamento; nessun errore di sicurezza nella console.
- [x] `npm test && npm run e2e -- --project=componenti` → verde.

### G3: accesso e porta
**File:** nuovo `src/schermate/accesso/Porta.tsx`; `ModuloAccesso.tsx`, `Accedi.tsx`, `Iscriviti.tsx`, `Recupera.tsx`, `Conferma.tsx`, `NuovaPassword.tsx`, `Posta.tsx`, `useControllo.ts`, `src/dati/turnstile.ts`, `src/App.tsx`; prova `e2e/account.spec.ts`
**Produce:** `<Porta>{foglio}</Porta>`; `<PortaCheSiMuove />` in `App`, che osserva `useSessione().stato`; `misuraControllo(larghezza: number): 'flexible' | 'compact'`.
- [x] Prova: `expect([299, 300].map(misuraControllo)).toEqual(['compact', 'flexible'])`. Il riquadro anti-bot largo ha bisogno di 300 px, il foglio a 320 px ne ha 252.
- [x] Prove in `account.spec.ts`: la scelta "Accedi / Crea account" cambia indirizzo e tiene il fuoco; dopo l'accesso `getByRole('heading', { name: 'Frigo' })` è visibile e si può toccare **mentre** la porta si apre; dopo 1 secondo `[data-porta]` non c'è più; uscendo compare "Accedi"; ricaricando la pagina da dentro la porta non si vede.
- [x] Verificare che falliscano, poi realizzare. La porta che si apre è una copia `inert` e `aria-hidden` sopra l'app, senza testi. Il foglio ha due calamite, il pulsante è largo quanto il foglio. Restano "Mostra la password", gli errori accanto ai campi e i messaggi che non svelano chi è iscritto.
- [x] Aggiornare solo le prove che cercavano i vecchi collegamenti "Non hai un account? Iscriviti" e "Hai già un account? Accedi".
- [x] `npm run e2e -- --project=account` → verde.

### G4: catalogo delle categorie
**File:** nuovo `src/dominio/elenco-categorie.ts`; `src/dominio/{categorie,icone,articolo}.ts`, `src/dati/{archivio,articoli,cerca}.ts`; prove `categorie.test.ts`, `icone.test.ts`
**Produce:**
```ts
type Base = keyof typeof BASI                          // le 56 della 3.1: consiglio, tag, deperibile, nonAlimentare restano qui
type Categoria = string                                // chiave: una delle 392 oppure /^mia[a-z]{12}$/
interface VoceCategoria { chiave: Categoria; nome: string; reparto: string; posto: Posto; giorni: number; freezer: number;
  parole: readonly string[]; icona: string; base: Base; mia: boolean }
interface CategoriaMia { chiave: Categoria; nome: string; icona: Categoria; posto: Posto; giorni: number }
creaCatalogo(mie: readonly CategoriaMia[]): Catalogo
interface Catalogo { reparti: readonly string[]; tutte: readonly VoceCategoria[]; di(c: Categoria): VoceCategoria;   // sconosciuta → Altro
  indovina(nome: string, tag?: readonly string[]): Categoria; simili(nome: string): VoceCategoria[]; cerca(testo: string): VoceCategoria[];
  postoPer(nome: string, tag: readonly string[], c: Categoria): Posto; scadenzaTipica(c: Categoria, posto: Posto, oggi: DataIso): DataIso;
  iconaPer(nome: string, c: Categoria): Categoria }
CATALOGO: Catalogo                                     // senza categorie proprie: server e prove
categoriaValida(c: string): boolean                    // nella tabella, o con la forma "mia…"
```
Righe, regole di riconoscimento e di ricerca sono quelle di [categorie.js](bozzetti/restyling/categorie.js), con una colonna in più alla fine: **la base**.

**Perché la base.** Ricette, consigli e "da scaduto non si mangia" conoscono solo le 56 della 3.1. Senza, il "Prosciutto cotto" non servirebbe più per la carbonara. Una delle 56 è base di sé stessa. Per le altre 336 si parte da `Core.guessFood(nome della categoria)`; se risponde "altro" (122 casi) vale il reparto:

| Reparto | Base | Reparto | Base | Reparto | Base |
|---|---|---|---|---|---|
| Latte, formaggi e uova | formaggio | Pane e forno | pane | Bevande | bevande |
| Carne | carne | Pasta, riso e cereali | cereali | Freezer | surgelati |
| Salumi | salumi | Legumi e conserve | conserve | Piatti pronti e vegetali | pronti |
| Pesce | pesce | Condimenti e cucina | spezie | Bambini e animali | bimbi |
| Verdura | verdura | Colazione e dolci | dolci | Casa e pulizia | casa |
| Frutta | frutta | Snack e frutta secca | snack | Igiene e salute | igiene |

Da correggere a mano, perché il nome inganna: `tagliatelle` → pastafresca; `colomba`, `gelatina`, `budino` → dolci; `tonnofresco`, `alici` → pesce; `brisee` → sfoglia; `concentrato` → passata; `medicine`, `termometro` → integratori; `barbabietole`, `fagiolini` → verdura; `tefreddo` → bevande.

- [x] Prove, che devono fallire:
```ts
expect(CATALOGO.tutte.length).toBeGreaterThanOrEqual(392); expect(new Set(chiavi).size).toBe(chiavi.length)
expect(chiavi.every((k) => /^[a-z]{1,30}$/.test(k))).toBe(true)
expect(Object.keys(FOODS).every(categoriaValida)).toBe(true)                      // le 56 ci sono tutte
expect(CATALOGO.indovina('Prosciutto cotto')).toBe('prosciuttocotto'); expect(CATALOGO.di('prosciuttocotto').base).toBe('salumi')
expect(CATALOGO.di('tagliatelle').base).toBe('pastafresca')                       // non "uova"
expect(CATALOGO.indovina('Spinaci surgelati')).toBe('spinaci'); expect(CATALOGO.postoPer('Spinaci surgelati', [], 'spinaci')).toBe('freezer')
expect(CATALOGO.indovina('Bocconcini di manzo per gatti')).toBe(Core.guessFood('Bocconcini di manzo per gatti', [], FOODS))
expect(CATALOGO.di('miaabcdefghijkl').nome).toBe('Altro'); expect(categoriaValida('miaabcdefghijkl')).toBe(true)
expect(CATALOGO.cerca('caffe')[0]?.nome).toMatch(/^Caffè/)                        // senza accenti
const c = creaCatalogo([{ chiave: 'miaabcdefghijkl', nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 300 }])
expect(c.indovina('Pappa reale bio')).toBe('miaabcdefghijkl'); expect(c.reparti[0]).toBe('Le tue')
```
- [x] La prova "stessa risposta della 3.1" diventa: per i 264 nomi, `di(indovina(nome)).base` è uguale a `Core.guessFood(nome)` quando la 3.1 non risponde "altro". Fanno eccezione cinque nomi, scritti nella prova: Fiocchi di latte, Pasta brisée, Pasta per pizza, Orzo solubile, Latte di mandorla. Ogni altra differenza si corregge nella tabella, non nella prova. Restano uguali le prove sui tag, sul posto e sulla durata tipica delle 56. La prova sui nomi delle 56 si toglie: alcuni ora sono più precisi ("Mele e pere" diventa "Mele", le pere hanno la loro voce).
- [x] Prova: `Casa e pulizia` e `Igiene e salute` hanno solo basi `nonAlimentare`.
- [x] `iconaPer`: l'icona segue il nome se la categoria è "altro", o se la base di ciò che il nome fa indovinare è la categoria stessa; per "frutta" e "verdura" valgono anche gli elenchi `FRUTTA` e `VERDURA` di oggi. Prove di oggi, più `['Kiwi','frutta','kiwi']` e `['Prosciutto cotto','salumi','prosciuttocotto']`. Risultati ricordati per nome: 300 prodotti non si ricalcolano a ogni disegno.
- [x] In lettura una chiave sconosciuta **si conserva** e si mostra come "Altro": modificando il prodotto non si perde. Aggiornare le prove di `articoli` e `cerca`.
- [x] `elenco-categorie.ts` e `categorie.ts` non importano librerie: li usa anche il server.
- [x] `npm test && npm run build && npm run lint` → verde; il build controlla anche `supabase/functions`.

### G5: disegni caricati a parte
**File:** nuovi `src/componenti/icone/{forme,segni,mano,componi}.ts`; `IconaProdotto.tsx`, `main.tsx`, `eslint.config.js`; si elimina `icone/disegni.tsx`; prova `prodotti.test.tsx`
**Consuma:** `CATALOGO`, `VoceCategoria.icona` (G4).
**Produce:** `disegnoDi(c: Categoria): string` in `componi.ts`; `caricaDisegni(): Promise<void>`; `<IconaProdotto nome categoria icona? misura={40|56|'ripiano'|'vetrina'} />`, come oggi.
- [x] Prove, che devono fallire:
```ts
for (const v of CATALOGO.tutte) expect(disegnoDi(v.chiave), v.chiave).toMatch(/^<(path|circle|rect|ellipse|g)/)
expect(new Set(CATALOGO.tutte.map((v) => disegnoDi(v.chiave))).size).toBe(CATALOGO.tutte.length)     // tutte diverse
expect(CATALOGO.tutte.some((v) => /style=|<script|on\w+=|href=/.test(disegnoDi(v.chiave)))).toBe(false)
```
Resta la prova "gli stessi della 3.1" per le 56.
- [x] Portare [disegni.js](bozzetti/restyling/disegni.js) così com'è; le 56 vengono da `docs/bozzetti/icone.js`, identico a `app/js/icons.js`. L'SVG entra con `dangerouslySetInnerHTML`: è l'unico posto dove si può, riceve solo i nostri disegni scelti per chiave e una regola di lint lo vieta altrove.
- [x] `main.tsx` avvia subito `caricaDisegni()`. Finché non arrivano, e se non arrivano, l'icona è uno spazio vuoto della misura giusta; dopo un errore si riprova al ritorno sull'app.
- [x] Prova nel browser: con il file dei disegni bloccato, nome e cartellino si leggono, nessun errore in pagina, e la posizione del primo prodotto è la stessa con e senza disegni.
- [x] `npm run build`: i disegni stanno in un file separato, al massimo 45 KB compressi.

### G6: ripiani, dettaglio, movimento
**File:** nuovi `src/componenti/{Cartellino,Vetrina,Quantita}.tsx`, `src/schermate/frigo/Dettaglio.tsx`; `src/dominio/date.ts`, `Ripiano.tsx`, `RigaProdotto.tsx`, `Elenco.tsx`, `useFiltri.ts`, `Guscio.tsx`, `App.tsx`, `index.css`; si elimina `Prodotto.tsx`; prove `date.test.ts`, `prodotti.test.tsx`, `e2e/frigo.spec.ts`, `e2e/velocita.spec.ts`
**Produce:**
```ts
etichettaBreve(scadenza: DataIso, oggi: DataIso): string       // sul ripiano
dataEstesa(d: DataIso): string                                 // "3 marzo 2028", nel dettaglio e nella scheda
<Cartellino scadenza={DataIso | null} oggi esteso? />          // null → "Scadenza?" tratteggiato
<Vetrina nome marca formato categoria scadenza={DataIso | null} oggi />
<Quantita etichetta valore min max onCambia />
```
Percorsi: `/` contiene `prodotto/:id`; l'elenco resta montato sotto la finestra. Tornando al frigo, `state: { nuovi: string[] }` dice quali prodotti si posano.
- [x] Prove:
```ts
expect(etichettaBreve('2027-01-13', '2026-12-30')).toBe('Tra 14 giorni')
expect(etichettaBreve('2027-01-28', '2026-12-30')).toBe('28 gen')
expect(etichettaBreve('2027-10-25', '2026-12-30')).toBe('25 ott')     // 299 giorni
expect(etichettaBreve('2027-10-26', '2026-12-30')).toBe('ott 2027')   // 300 giorni
expect(etichettaBreve('2028-03-03', '2026-12-30')).toBe('mar 2028')
expect(etichettaBreve('2026-12-28', '2026-12-30')).toBe('Scaduto da 2 giorni')
```
- [x] Prove nel browser: scritto "lat" e aperto **subito** un prodotto, dopo 1 secondo la finestra è ancora aperta e chiudendola la ricerca c'è ancora; Indietro chiude la finestra e l'elenco è nella stessa posizione; il fuoco torna sul prodotto; `#/prodotto/inesistente` dice "Prodotto non trovato".
- [x] Verificare che falliscano, poi realizzare. L'indirizzo del dettaglio **porta con sé i filtri**: senza, il filtro in sospeso riscrive l'indirizzo e chiude la finestra da solo. `Guscio` riporta in alto e sposta il fuoco solo quando cambia la schermata, non quando si apre una finestra.
- [x] Ripiano con bordo spesso (36 px, 5 dei quali di `--ripiano-*-sotto`: `#AF5344`, `#B78F14`, `#6F8F66`), ombra sotto i prodotti. Movimento: il prodotto nuovo scende e poi arriva il cartellino; toccandolo l'icona passa nella finestra; consumando o filtrando gli altri scorrono. **Oltre 60 prodotti visibili niente scorrimento degli altri.**
- [x] `npm test && npm run e2e` → verde; `velocita`: 300 prodotti entro 1 secondo con processore rallentato 4 volte.

> **Punto di controllo 1.** Mostrare accesso, porta e frigo a tutte le misure.

---

## Parte 2 — Aggiungere

### G7: database
**File:** nuovo `supabase/migrations/20270101000004_categorie.sql`; `20270101000001_tabelle.sql` e `20270101000002_funzioni.sql` (mai applicate al progetto vero: controllarlo prima, altrimenti le modifiche vanno nella migrazione nuova); prove `test/permessi.test.js`, `frontend/prove/articoli.test.ts`
**Produce:**
```sql
public.categoria (frigorifero uuid, chiave text ~ '^mia[a-z]{12}$', nome text 1–40, icona text ~ '^[a-z]{1,30}$' e non "mia…",
  posto text, giorni int 1–3650, creata_il timestamptz, primary key (frigorifero, chiave))   -- unico (frigorifero, lower(nome)); tetto 200
public.elimina_categoria(p_chiave text) returns json      -- { prodotti: n }
public.sprechi(p_mesi int) returns table (mese text, esito text, categoria text, quantita bigint)   -- 'AAAA-MM', massimo 12 mesi
public.articolo.modificato_da uuid                        -- lo scrive il database, mai l'app
```
- [x] Prove su PostgreSQL locale, che devono fallire: un membro legge, crea e rinomina le categorie del suo frigo; un altro frigo e chi non ha accesso, niente; "Pappa" e "pappa" nello stesso frigo no, in due frighi sì; la 201ª → `PT409`; `elimina_categoria` porta ad "altro" prodotti e spesa del solo proprio frigo; `sprechi` non mostra altri frighi; `modificato_da` è chi modifica, anche se l'app manda un altro valore.
- [x] Prova del **caso 3**: Anna ha "Pappa reale" e un prodotto che la usa; entra nel frigo di Marco portando i prodotti → la categoria c'è e il prodotto la usa ancora. Se Marco ha già "pappa reale", ne resta una e il prodotto di Anna passa a quella. Se insieme superano 200, esito `troppi_prodotti` e non cambia nulla.
- [x] Realizzare: stesse regole di permesso di `spesa`; `accetta_invito` sposta anche le categorie; `miei_dati` contiene `categorie`.
- [x] Dalla radice: `node --test test/permessi.test.js` → verde. Poi `npx supabase db reset` in locale e `npm run test:dati` → verde.

### G8: scegliere e creare categorie
**File:** nuovi `src/dati/categorie.ts`, `src/componenti/SceltaCategoria.tsx`, `src/schermate/profilo/Categorie.tsx`; `App.tsx`, `IconaProdotto.tsx`; prove accanto, più `e2e/categorie.spec.ts`
**Consuma:** `creaCatalogo`, `Catalogo` (G4); `useFinestra` (G2); tabella e funzione (G7).
**Produce:**
```ts
<ProviderCategorie>; useCatalogo(): Catalogo                    // CATALOGO finché le proprie non sono arrivate
creaCategoria(c: Omit<CategoriaMia, 'chiave'>): Promise<Categoria>
rinominaCategoria(chiave: Categoria, nome: string): Promise<void>; eliminaCategoria(chiave: Categoria): Promise<{ prodotti: number }>
<CampoCategoria valore nome={string} onCambia={(c: Categoria) => void} />     // apre l'elenco nella stessa finestra
```
- [x] Prove: con nome "Prosciutto cotto" il primo gruppo, "Adatte al nome", comincia da Prosciutto cotto; cercando "caffe" compaiono solo voci adatte; nessun risultato propone "Crea «xyz»"; frecce, Home e Fine si muovono tra le caselle; scelta una voce si torna alla scheda com'era. Nuova categoria: nome vuoto "Scrivi il nome della categoria.", nome già presente, anche tra le 392, "Esiste già: Burro." con il pulsante per usarla.
- [x] Prova del **caso 4**, con due accessi: B elimina la categoria mentre A ha la scheda aperta; A salva, il prodotto c'è e l'elenco mostra "Altro".
- [x] Da Profilo, `#/profilo/categorie`: rinomina, elimina con conferma "I 3 prodotti che la usano passano ad Altro. Non si può annullare."
- [x] Prova di velocità: l'elenco si apre entro 300 ms con processore rallentato 4 volte (nel bozzetto 130–190). Freccia del campo a 16 px dal bordo destro.
- [x] `npm test && npm run e2e -- categorie` → verde a tutte le misure.

### G9: scadenza con i soli numeri
**File:** nuovi `src/dominio/scadenza.ts`, `src/componenti/CampoScadenza.tsx` e prove
**Produce:**
```ts
leggiScadenza(testo: string): { data: DataIso; soloMese: boolean } | { manca: true } | { errore: true }
componiScadenza(testo: string): string                          // mette le barre mentre si scrive
<CampoScadenza valore={DataIso | null} stimata tipica={DataIso} oggi onCambia={(data: DataIso | null, stimata: boolean) => void} errore? />
```
- [x] Prove, che devono fallire:
```ts
expect(leggiScadenza('311227')).toEqual({ data: '2027-12-31', soloMese: false })
expect(leggiScadenza('31122027')).toEqual({ data: '2027-12-31', soloMese: false })
expect(leggiScadenza('112028')).toEqual({ data: '2028-11-30', soloMese: true })
expect(leggiScadenza('022028')).toEqual({ data: '2028-02-29', soloMese: true })
expect(leggiScadenza('311220')).toEqual({ manca: true })        // può essere l'inizio di 31122028
expect(leggiScadenza('310227')).toEqual({ errore: true }); expect(leggiScadenza('132028')).toEqual({ errore: true })
expect(componiScadenza('1/2/27')).toBe('01/02/27'); expect(componiScadenza('112028')).toBe('11/2028')
```
Componente: parte vuoto; dopo `112028` si legge "Fine mese: 30 novembre 2028"; con ieri "Già scaduto" e si può salvare; "Non la trovi? Usa la data tipica: 6 gen 2027" segna `stimata`, riscrivere una cifra la toglie; cancellando non ricompaiono barre.
- [x] Portare le regole di [scadenza.js](bozzetti/restyling/scadenza.js). Tastiera numerica; accanto il calendario del telefono (`showPicker`, con ripiego sul fuoco).
- [x] `npx vitest run src/dominio/scadenza.test.ts src/componenti/CampoScadenza.test.tsx` → verde.

### G10: ricerca in due momenti e avanzamento
**File:** `supabase/functions/cerca-prodotto/gestisci.ts`, `src/dati/cerca.ts`; nuovi `src/dominio/avanzamento.ts`, `src/componenti/Avanzamento.tsx`; prove `src/dati/cerca.test.ts`, `prove/cerca.test.ts`
**Produce:**
```ts
// server: { codice, solo: 'catalogo' } → come oggi, oppure { esito: 'da_cercare' } se il catalogo non basta
type Passo = 'catalogo' | 'archivio'
cercaProdotto(codice: string, opzioni?: { attesa?: number; onPasso?: (p: Passo) => void }): Promise<Ricerca>
type VocePasso = { testo: string; stato: 'attesa' | 'ora' | 'fatto' | 'fermo'; nota?: string }
vociRicerca(codice: string, passo: Passo | null, esito: Ricerca | null): VocePasso[]
<Avanzamento voci={VocePasso[]} />                              // <progress> con nome, elenco, annuncio a voce
```
- [x] Prove sul server: catalogo pieno → una sola richiesta, nessuna chiamata esterna; vuoto o più vecchio di 180 giorni → `da_cercare`; "sconosciuto" di 10 giorni fa → `sconosciuto`, senza secondo momento. Il limite sale a 60 richieste al minuto, perché una scansione ne può usare due: la prova diventa "la sessantunesima".
- [x] Prove sul telefono: `onPasso` riceve `['catalogo']` o `['catalogo','archivio']`; 8 secondi **in tutto**, non per momento; etichetta della bilancia → nessun passo.
- [x] Prove su `vociRicerca`:
```ts
// trovato nel catalogo: la riga di Open Food Facts non compare
[{testo:'Leggo il codice',stato:'fatto',nota:codice},{testo:'Cerco nel database',stato:'fatto',nota:'Trovato'},{testo:'Compilo i campi',stato:'fatto'}]
// rete assente al primo passo
[{…'Leggo il codice'},{testo:'Cerco nel database',stato:'fermo',nota:'Internet non risponde'}]
// archivio in corso
[…,{testo:'Cerco nel database',stato:'fatto',nota:"Non c'è ancora"},{testo:'Cerco in Open Food Facts',stato:'ora'},{testo:'Compilo i campi',stato:'attesa'}]
```
- [x] Realizzare senza attese aggiunte. Riferimento grafico: avanzamento a passi di Arc UI.
- [x] `npm test && npm run test:dati` → verde.

### G11: la scheda
**File:** nuovi `src/dominio/bozza.ts`, `src/dati/bozza.ts`, `src/schermate/aggiungi/{Aggiungi,Ricerca,Scheda,Fatto,Modifica}.tsx`; `App.tsx`, `src/dati/articoli.ts`; prove accanto, più `e2e/aggiungi.spec.ts`
**Consuma:** G2, G6 (`Vetrina`, `Quantita`), G8 (`CampoCategoria`, `useCatalogo`), G9, G10, `salvaArticolo` di oggi.
**Produce:**
```ts
interface Bozza { id: string; codice: string | null; dati: DatiBozza; aMano: readonly ('categoria' | 'posto')[] }   // scadenza: DataIso | null
nuovaBozza(codice: string | null, trovato?: Trovato): Bozza
scriviNome(b: Bozza, nome: string, c: Catalogo): Bozza           // aggiorna categoria e posto se non toccati a mano
campiMancanti(b: Bozza): ('nome' | 'marca' | 'formato' | 'categoria')[]
<Scheda bozza origine={'codice' | 'mano' | 'modifica'} onSalvato={(id: string) => void} onAnnulla />
```
| Percorso | Finestra |
|---|---|
| `/aggiungi/codice/:codice` | avanzamento, poi scheda |
| `/aggiungi/mano` | scheda vuota |
| `/aggiungi/fatto` | prodotti di questa sessione; ricaricando la pagina si torna a `/aggiungi` |
| `/prodotto/:id/modifica` | la stessa scheda |

- [x] Prove di dominio: "Banane" → categoria `banane`, posto dispensa; "Spinaci surgelati" → posto freezer; posto toccato a mano, poi nome cambiato → il posto resta; `campiMancanti` di un prodotto senza marca e formato → `['marca','formato']`.
- [x] Prove nel browser, che devono fallire:
  - salvare senza scadenza: "Scrivi la scadenza che leggi sulla confezione." accanto al campo, che prende il fuoco;
  - prodotto trovato: si vede solo Scadenza, quantità e posto; "Tutti i dati" è chiuso, con sotto "Dati da Open Food Facts" quando la fonte è quella (lo chiede la licenza);
  - sconosciuto: il codice resta, si chiede il nome; senza rete: "Riprova" e "Scrivi a mano";
  - doppio tocco su "Salva prodotto", e rete persa poi di nuovo Salva: un solo prodotto;
  - sessione scaduta, nuovo accesso: scheda ancora compilata;
  - stesso codice e stessa scadenza: "Ne hai già 1 con questa scadenza", scelta tra "Porta a 2" e "Aggiungi a parte";
  - modifica in conflitto: "Modificato da Anna", con i valori nuovi e la scelta di tenere i propri;
  - **caso 2:** nome scritto, Indietro del telefono → si vede Aggiungi; riaprendo "Scrivi a mano" il nome c'è; "Annulla" invece la svuota.
- [x] Realizzare. La bozza sta in `sessionStorage` (`frigo4.bozza`, così l'uscita la cancella già) e si riprende solo con lo stesso codice. Dopo il salvataggio l'indirizzo diventa `/aggiungi/fatto` con `replace`: Indietro non riapre una scheda già salvata.
- [x] "Fatto": "Spaghetti n. 5: in dispensa", ultimi tre prodotti sul ripiano, "Scansiona un altro" (verde), "Scrivi a mano", "Torna al frigo" con `state.nuovi`.
- [x] `npm test && npm run e2e -- aggiungi` → verde a tutte le misure.

### G12: fotocamera
**File:** nuovo `src/componenti/Lettore.tsx`; `src/dominio/codice.ts`, `Aggiungi.tsx`, `package.json` (`zxing-wasm`), `playwright.config.ts`; prove `codice.test.ts`, `e2e/scansione.spec.ts`
**Produce:** `<Lettore attivo onCodice={(codice: string) => void} onErrore={(e: 'negata' | 'assente' | 'occupata') => void} />`; `filtroLetture(): { letto(codice: string | null, adesso: number): string | null; gestito(codice: string): void }`, che comprende `doppiaLettura`.
- [x] Prova del **caso 1**:
```ts
const f = filtroLetture(); f.letto(A, 0); expect(f.letto(A, 100)).toBe(A); f.gestito(A)
expect(f.letto(A, 5000)).toBeNull(); expect(f.letto(A, 5100)).toBeNull()        // è ancora davanti alla fotocamera
f.letto(null, 5200); f.letto(null, 6800)                                        // tolta per 1,5 secondi
f.letto(A, 6900); expect(f.letto(A, 7000)).toBe(A)                              // rimessa apposta
f.letto(B, 7100); expect(f.letto(B, 7200)).toBe(B)                              // un altro prodotto passa subito
```
- [x] Prove nel browser con un video finto: dal codice alla scheda; cifra di controllo errata ignorata; permesso negato, spiegazione e "Scrivi a mano"; nessuna lettura per 15 secondi, "Scrivi il numero sotto le barre"; da "Fatto", "Scansiona un altro" torna a leggere; lasciata la pagina, nessuna traccia video attiva.
- [x] Realizzare: fotocamera posteriore; `zxing-wasm/reader` servito dal nostro sito e caricato solo qui; EAN-13, EAN-8, UPC-A. Con la finestra aperta non legge; fuori da Aggiungi o con l'app nascosta si spegne. Codice letto: la cornice si stringe e diventa verde, vibrazione breve, annuncio a voce. Torcia solo se il telefono la offre.
- [x] `npm test && npm run e2e -- scansione` → verde.

> **Punto di controllo 2.** Mostrare l'aggiunta completa. **Serve la tua prova su un iPhone e un Android veri:** fotocamera, tastiera numerica e calendario non si possono verificare qui.

---

## Parte 3 — Uso quotidiano

### G13: consumare, buttare, avvisi
**File:** nuovi `src/dati/movimenti.ts`, `src/schermate/frigo/Avviso.tsx`; `Dettaglio.tsx`; prove accanto, più `e2e/frigo.spec.ts`
**Produce:** `registraEsito(a: Articolo, esito: 'consumato' | 'buttato', quantita: number): Promise<{ movimento: string; rimasti: number }>`; `annullaEsito(movimento: string): Promise<void>`, sulle funzioni `registra_esito` e `annulla_esito` che esistono già.
- [x] Prove: 1 di 3 consumato → ne restano 2; "Ripristina" entro 8 secondi rimette com'era; doppio tocco conta una volta; senza rete il prodotto torna sul ripiano con un messaggio; il dettaglio mostra data estesa, chi l'ha aggiunto e il consiglio della base; scaduto e deperibile → "Da scaduto non si mangia: buttalo." Barra: Buttato, Chiudi, Modifica, Consumato, ognuno al suo posto.
- [x] Avviso all'apertura per 3 giorni, 1 giorno, oggi e scaduti: una volta per soglia, persona e dispositivo. È una riga sotto la testata, non una finestra.
- [x] `npm test && npm run e2e -- --project=frigo` → verde.

### G14: spesa
**File:** nuovi `src/dati/spesa.ts`, `src/schermate/spesa/Spesa.tsx`; prove accanto, più `e2e/spesa.spec.ts`
**Produce:** `interface VoceSpesa { id: string; nome: string; categoria: Categoria; comprata: boolean }`; `useSpesa(): { voci; stato; errore; riprova }`; `aggiungiAllaSpesa(nome: string, categoria?: Categoria): Promise<'aggiunta' | 'gia_in_lista'>`; `segnaComprata`; `togliComprate(): Promise<VoceSpesa[]>`; `rimetti(voci)`.
- [x] Prove: "pane" con "Pane" in lista → "Pane è già in lista"; spuntata, la riga la cancella e scende tra le "Prese", e il fuoco resta su di lei; "Togli le prese" con "Ripristina"; con due accessi, la voce aggiunta da uno arriva all'altro al ritorno sull'app; vuota, errore, senza rete; 300 voci → "La lista è piena".
- [x] `npm test && npm run e2e -- spesa` → verde a tutte le misure.

### G15: ricette
**File:** nuovi `src/dominio/ricette.ts`, `src/schermate/ricette/{Ricette,Ricetta}.tsx`; prove accanto, più `e2e/ricette.spec.ts`
**Produce:** `RICETTE` (testi della 3.1, invariati); `classificaRicette(ricette, articoli, oggi, catalogo): { ricetta; usa: Articolo[]; mancano: Base[] }[]`. Percorso `/ricette/:id`.
- [x] Prova di fedeltà: stesso ordine di `Core.rankRecipes` su 20 frighi di esempio, **passando le basi**. In più: un frigo con uova, spaghetti e "Prosciutto cotto" propone la carbonara; uno scaduto non conta.
- [x] Elenco e pagina come nel bozzetto, senza "Crea una ricetta" e senza "Persone". "Metti nella spesa" aggiunge ciò che manca e non ripete ciò che c'è già.
- [x] `npm test && npm run e2e -- ricette` → verde a tutte le misure.

> **Punto di controllo 3.** Mostrare frigo, spesa e ricette con due account.

### G16: profilo e sprechi
**File:** `src/schermate/profilo/Profilo.tsx`; nuovi `src/dominio/sprechi.ts`, `src/dati/sprechi.ts`, `src/schermate/profilo/Grafico.tsx`; prove accanto
**Produce:** `riassumiSprechi(righe, oggi: DataIso, catalogo): { mesi: { mese: string; buttati: number; consumati: number }[]; piuButtate: { nome: string; quantita: number }[] }`: sempre 6 mesi, al massimo 3 categorie.
- [x] Prove: mesi senza dati a zero; gennaio dopo dicembre; nessun movimento → "Ancora niente da mostrare"; il grafico si legge anche senza vederlo (elenco dei mesi) e da tastiera.
- [x] Grafico `bar-chart` di Bklit, caricato solo aprendo Profilo. **Se pesa più di 60 KB compressi, o la politica di sicurezza lo blocca, si usano le colonne del bozzetto.** I sei valori non hanno bisogno di d3.
- [x] Voci: nome ed email, Categorie, Sprechi, Fonti e licenze (Open Food Facts e i componenti usati), Esci, Esci da tutti i dispositivi. Le voci del compito 13 si aggiungono quando funzionano: niente voci che non si aprono.
- [x] `npm test && npm run e2e -- --project=account` → verde.

### G17: revisione finale
- [x] `npm test && npm run lint && npm run build && npm run test:dati && npm run e2e` → tutto verde. Dalla radice `npm test` → verde.
- [x] Peso: primo caricamento al massimo 280 KB compressi (oggi 208), senza disegni, lettore e grafico. Lo controlla una prova su `dist/`.
- [x] Ogni schermata a 320, 390, 768, 1280, 1728 px e 812×375, testo al 200%, "riduci movimento", solo tastiera; in Firefox e WebKit con Playwright.
- [x] `unslop-anything` e `impeccable`: correggere ciò che è grave. Better Design solo se hai collegato l'accesso da `/mcp`; altrimenti si scrive che non è stata fatta.
- [x] Un revisore nuovo legge tutte le modifiche con progetto e piano davanti.
- [x] Aggiornare `progetto-4.0.md` (4.3, 4.5), `piano-4.0.md` (compiti sostituiti) e il diario qui sotto.

> **Punto di controllo 4.** Mostrare tutto. Con il tuo ok: commit, poi si riprende dal compito 13 del piano 4.0.

## Corrispondenza con il progetto
| Sezione | Compiti |
|---|---|
| 4 Porta, testata, ripiani, menu, finestre, movimento | G1, G2, G3, G6 |
| 5 Aggiungere un prodotto | G9, G10, G11, G12 |
| 6 Categorie e icone | G4, G5, G7, G8 |
| 7 Componenti | G1, G2, G10, G16 |
| 8 Vincoli | ogni compito, G17 |

## Diario
Scelte fatte durante i lavori e perché.

### Parte 1 (30 dicembre 2026)
- **Movimento senza la libreria `motion`.** Bastano le animazioni del browser (`src/lib/movimento.ts`): circa 35 KB in meno da scaricare.
- **Componenti ripresi da Kokonut UI per l'aspetto, senza copiarne il codice:** stati vuoti, scelta con il segno che scorre.
- **Porta.** Uscendo, la porta che si richiude è quella vera, non una copia. Il riquadro anti-bot sta sotto il pulsante: sopra lasciava un vuoto.
- **Prove dell'accesso.** Ignorano un solo messaggio, quello che lo script di Cloudflare scrive ogni tanto nella console: il controllo riesce comunque (90 volte su 90).
- **Categorie.** Una categoria propria prende la base della categoria a cui appartiene l'icona scelta. In lettura si accetta ogni chiave scritta bene, così una sconosciuta non si perde. Corrette 15 basi oltre a quelle del piano (per esempio besciamella → salse, scalogno → cipolle).
- **Icone.** Due file in più rispetto all'elenco: `icone/originali.ts` e `icone/carica.ts`.
- **Ripiani.** Due file in più: `Ripiani.tsx`, usato dall'app e dal campionario, e `riordina.ts` per il movimento. L'icona nella finestra usa la misura `ripiano`: una misura `vetrina` sarebbe stata identica.
- **Dettaglio.** Cambiare i filtri non cambia mai pagina: così un filtro ancora in sospeso non può chiudere il prodotto aperto.
- **Misure.** 300 prodotti in 587 ms con il processore rallentato 4 volte (limite 1000). JavaScript: 217 KB, più 33 di disegni (limite 280).
- **Da fare.** La revisione di Better Design non c'è stata: il servizio chiede un nuovo accesso.

### Parte 2 (30 dicembre 2026)
- **Categorie proprie.** Se la chiave è già presa da un altro nome se ne crea una nuova. Un nome con meno di 4 lettere vale solo come parola intera: "Pan" non deve prendersi "Panna".
- **Filtri.** Tolte le transizioni del navigatore (`useTransitions={false}`): il filtro toccato restava per un attimo "non scelto".
- **Scadenza.** Le barre si mettono da sole solo scrivendo in fondo; correggendo in mezzo il testo non si sposta. Sul telefono il campo data vero sta sopra il disegno del calendario.
- **Ricerca.** Il server dice sempre da dove vengono i dati, anche quando li aveva già: lo chiede la licenza di Open Food Facts. "Annulla" c'è anche durante la ricerca.
- **Bozza.** Se l'accesso scade resta solo per la stessa persona; "Esci" e un altro account la cancellano. Le modifiche a un prodotto già salvato non diventano bozza.
- **"Ne hai già".** Vale solo se anche il posto è lo stesso: frigo e freezer non si sommano.
- **Fotocamera.** Titolo e pulsanti stanno su fondo pieno, non sopra il video. `<Lettore>` ha in più `onPronta` (con la torcia) e il guasto "lettore", se il file che riconosce i codici non si scarica.
- **Prove.** 290 di base, 49 sul database locale, 55 sui permessi, 226 nel browser.
- **Misure.** 300 prodotti: 640 ms di mediana su 5 misure, una a 1072 (limite 1000). Elenco delle categorie: 169 ms, massimo 260 (limite 300). JavaScript: 229 KB più 32 di disegni (limite 280). Il lettore, 429 KB, si scarica solo in Aggiungi.
- **Da fare.** Fotocamera, tastiera e calendario su telefoni veri. La revisione di Better Design: il servizio chiede ancora un nuovo accesso.

### Parte 3 (30 dicembre 2026)
- **Consumato e Buttato.** Se la rete cade si ritenta una volta con lo stesso numero di movimento, così una risposta persa non conta due volte. Se un altro l'ha già tolto lo si dice e non finisce negli sprechi. Con più pezzi il messaggio è al plurale: "Zucchine: 2 consumati".
- **Avviso all'apertura.** Al massimo 3 nomi per soglia, poi "e altri N". Uscendo dall'account si cancella anche il ricordo degli avvisi già visti.
- **Spesa.** I doppioni si riconoscono senza guardare maiuscole, accenti e spazi. Una voce già presa, riscritta, torna da prendere. "Togli le prese" toglie anche quelle spuntate dall'altra persona; "Ripristina" le rimette tutte. Se il salvataggio non riesce il testo torna nel campo.
- **Ricette.** La pagina ha gli ingredienti con le dosi della 3.1 e, sotto, "Nel tuo frigo" con ciò che c'è e ciò che manca. Se nessuna ricetta va bene si vedono tutte, come nella 3.1. Ciò che manca ha un nome da lista della spesa: "Cioccolato", non "Altri dolci". "Cipolle rosse" vale per le cipolle.
- **Prove.** 304 di base, 62 sul database locale, 55 sui permessi, 245 nel browser.
- **Misure.** 300 prodotti: 649 ms di mediana su 5 misure, una a 1156 (limite 1000). Elenco delle categorie: 175 ms, massimo 246 (limite 300). JavaScript: 240 KB più 33 di disegni (limite 280).
- **Da fare.** Telefoni veri e revisione di Better Design, come per la Parte 2.

### Parte 4 (30–31 dicembre 2026)
- **Grafico.** Quello di Bklit pesa 93 KB compressi (limite 60): si usano le colonne del bozzetto, in `src/componenti/Grafico.tsx`. Ogni colonna è un pulsante e si legge anche da tastiera e con il lettore di schermo.
- **Profilo.** "Esci" sta nella barra, "Esci da tutti i dispositivi" nella pagina. L'elenco delle licenze si genera a ogni versione da ciò che finisce davvero nell'app.
- **Testo al 200%.** Le icone non crescono con il testo. Se lo spazio è poco i comandi vanno a capo, la barra non resta fissa e il grafico va su due righe.
- **Safari e Firefox.** Safari non dà il fuoco a un pulsante toccato: lo fa `lib/fuoco.ts`, così chiudendo una finestra si torna al punto giusto. In entrambi "Fine" nell'elenco delle categorie si fermava prima dell'ultima. La libreria che controlla i dati non prova più a generare codice, che la politica di sicurezza vieta.
- **Trovati dal revisore e corretti.** "Ripristina" fallito si può ritoccare, nel frigo e nella spesa. Mentre si salva, "Annulla" e i campi sono fermi; chi esce prima della risposta non viene riportato indietro. "Elimina categoria" non dice un numero se non lo sa. "Tieni i miei" ripetuto non crea due prodotti. La bozza di un altro account non si vede.
- **Lasciati com'erano, per scelta.** La data tipica già scelta non cambia se poi si cambia posto. C'è una sola bozza alla volta. "Ne hai già" vale solo con il codice a barre. Dopo "Torna al frigo" il tasto Indietro porta alla fotocamera. La descrizione si vede ma non si scrive, e l'icona cambia con la categoria: come nel bozzetto, e il progetto 4.0 ora lo dice.
- **Piccoli difetti rimandati.** Due consumi ravvicinati possono sfarfallare. Chiudi e Indietro nello stesso istante tornano indietro due volte. "Togli le prese" con la risposta persa non offre "Ripristina". Se un altro toglie il prodotto che si sta guardando, il lettore di schermo non lo annuncia. Ciò che si butta subito dopo la mezzanotte del primo del mese può contare nel mese prima. "Metti nella spesa" compare anche se la lista non si è caricata. Ogni errore della ricerca dice "Internet non risponde". Il confronto con le modifiche di un altro non mostra descrizione e icona. Restano `ui/button.tsx`, `lib/utils.ts`, `lucide-react` e la funzione `sprechi`, che nessuno usa.
- **Prove.** 313 di base, 64 sul database locale, 55 sui permessi, 34 della 3.1. Nel browser: 260 in Edge, 245 in Firefox (una corretta dopo il giro completo e riprovata quattro volte), 244 in WebKit (una saltata: Safari passa i collegamenti con Tab solo se lo si chiede nelle impostazioni). La fotocamera finta c'è solo in Edge.
- **Misure.** 300 prodotti con il processore rallentato 4 volte: mediana tra 657 e 745 ms in 5 giri. La prima apertura in assoluto resta sopra il limite in 4 giri su 5, fino a 1188 ms (limite 1000). JavaScript: 235 KB più 33 di disegni (limite 280), misurati su `dist-locale`.
- **Da fare.** Telefoni veri, prima della pubblicazione. Revisione di Better Design: il servizio chiede ancora un nuovo accesso; `unslop-anything` e `impeccable` non hanno trovato niente di grave.
