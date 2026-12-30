# Restyling e nuova scansione: progetto

Stato: **approvato** (2026-12-30), comprese le modifiche a menu a discesa e categorie. Riguarda solo la 4.0 (`frontend/`). La 3.1 e il tablet non cambiano.
Bozzetto cliccabile: [bozzetti/restyling/index.html](bozzetti/restyling/index.html). Lavori: [piano-restyling.md](piano-restyling.md).

## 1. Perché
Mettere via la spesa dev'essere veloce, e l'app deve sembrare finita. Oggi i ripiani si riconoscono, il resto è piatto e la scansione non esiste ancora.

**Obiettivi**
1. Dopo la lettura del codice si vede sempre che cosa sta succedendo.
2. La scadenza si chiede ogni volta, con la scansione e a mano.
3. Finito un prodotto, dalla stessa finestra se ne aggiunge un altro o si torna al frigo.
4. Grafica e movimento nuovi in ogni schermata: accesso, frigo, ricette, aggiungi, spesa, profilo.

**Sarebbe un fallimento se** le animazioni facessero aspettare, se la barra mostrasse passaggi inventati, o se l'app sembrasse un modello uguale a tanti altri.

**Non fa:** tema scuro, foto dei prodotti, lettura della data con la fotocamera, funzioni AI (restano nella 4.1).

## 2. Deciso da te
- I ripiani restano: rosso scaduti, giallo in scadenza, bianco più avanti, con il cartellino sul bordo.
- Barra di avanzamento con i testi dei passaggi, poi finestra in sovraimpressione.
- Dalla finestra: nuova scansione, inserimento a mano, ritorno alla schermata iniziale.
- La freccia dei menu che si aprono sta a 16 px dal bordo destro, chiusa e aperta.
- Almeno 250 categorie con la loro icona, e se ne possono aggiungere altre.

## 3. Strade considerate
| Strada | Pro | Contro |
|---|---|---|
| **Tenere i ripiani e rifare il resto (scelta da te)** | L'app resta riconoscibile, il lavoro già fatto si riusa | I colori dei ripiani limitano quelli del resto |
| Ripartire da zero | Libertà totale | Si perde l'unico elemento che distingue l'app |
| Montare blocchi già pronti delle librerie | Veloce | Stili diversi tra loro, aspetto generico |

## 4. L'idea: un frigo vero
| Elemento | Come |
|---|---|
| **Accesso** | È la porta chiusa del frigo, verde smaltato. Il modulo è un foglio tenuto da due calamite. Accedendo la porta si apre sui ripiani; uscendo si richiude |
| **Testata** | Stesso verde della porta in ogni sezione, con titolo, stato e filtri |
| **Ripiani** | Colori di oggi. Il bordo prende spessore, i prodotti poggiano davvero. Sul cartellino le date lontane sono brevi ("28 gen", "mar 2028"): quella intera è nel dettaglio |
| **Menu** | Stesse cinque voci, stesso ordine. "Aggiungi" è un pulsante rotondo più grande al centro |
| **Finestre** | Salgono dal basso su telefono, al centro su computer |
| **Caratteri** | Bricolage per i titoli, Atkinson per il testo: già nell'app, leggibili |
| **Pulsanti** | Colori e posti della sezione 7.2 del progetto 4.0, invariati |

### Movimento
Ogni animazione spiega qualcosa e dura meno di mezzo secondo, tranne la porta (0,7).
| Quando | Cosa si muove |
|---|---|
| Accedi, Esci | La porta si apre o si chiude |
| Prodotto aggiunto | Scende e si posa sul ripiano, poi arriva il cartellino |
| Prodotto toccato | L'icona passa dal ripiano alla finestra |
| Consumato, buttato, filtro | Gli altri prodotti scorrono al posto nuovo |
| Codice letto | La cornice si stringe e diventa verde |
| Voce della spesa presa | Una riga la cancella, poi scende tra le prese |

Con "riduci movimento" attivo restano solo dissolvenze brevi. Niente sfondi animati.

## 5. Aggiungere un prodotto
```
Aggiungi ─► Fotocamera ─► Avanzamento ─► Scheda ─► Fatto ─┬─► Scansiona un altro
                └─► Scrivi a mano ─────────►┘             ├─► Scrivi a mano
                                                          └─► Torna al frigo
```
**Avanzamento.** I passaggi sono quelli veri: Leggo il codice, Cerco nel database, Cerco in Open Food Facts (solo se serve), Compilo i campi. Nessuna attesa aggiunta: un prodotto già noto passa in un attimo.
Per dirlo davvero, `cerca-prodotto` va interrogata in due momenti, prima il catalogo e poi l'archivio esterno. Oggi il piano prevede una sola risposta finale.

**Scheda.** Una sola, per scansione, inserimento a mano e modifica.
- In alto il prodotto sul ripiano, con il cartellino che cambia mentre si scrive la data.
- Subito dopo la scadenza, poi solo i dati che mancano, quantità e posto. Gli altri dati stanno in "Tutti i dati", chiuso.
- "Ripeti la scansione" se il prodotto è quello sbagliato.

**Scadenza.** Parte vuota: nessuna data entra senza che tu l'abbia vista. Si scrive con i soli numeri.
| Scritto | Diventa |
|---|---|
| `311227` | 31 dicembre 2027 |
| `31122027` | 31 dicembre 2027 |
| `112028` | 30 novembre 2028: sulla confezione c'è solo il mese |
| "Usa la data tipica" | data proposta dall'app, segnata "stimata" |

Una data passata si può salvare, con l'avviso "Già scaduto".

**Fatto.** I prodotti aggiunti in questa sessione restano in fila su un ripiano, così si vede dove si è arrivati.

| Se succede | L'app |
|---|---|
| Prodotto sconosciuto | Tiene il codice e chiede il nome |
| Dati incompleti | Mostra solo i campi vuoti |
| Senza rete | Dice in quale passaggio si è fermata: Riprova o Scrivi a mano |

**Cambia rispetto al progetto 4.0:** la scadenza non è più già compilata (4.3); la scheda è una finestra e non una pagina; dopo il salvataggio c'è "Fatto". Restano validi bozza conservata, niente doppioni e conflitti.

## 6. Categorie e icone
Sono **392, in 19 reparti**, ognuna con un'icona diversa, disegnata per l'app nello stile di quelle di oggi. Le 56 della 3.1 ci sono tutte con la stessa chiave: i prodotti già salvati non cambiano.

**Sceglierla.** L'app la capisce dal nome. Per cambiarla, il campo Categoria apre un elenco nella stessa finestra: prima quelle adatte al nome, poi i reparti. Si cerca scrivendo, anche senza accenti, o si salta a un reparto. Tornando indietro la scheda è com'era.

**Aggiungerne una dall'app.** "Nuova categoria" chiede nome, icona (una qualsiasi delle 392), posto e durata tipica. Finisce nel gruppo "Le tue" e da quel momento si riconosce dal nome. I nomi doppi sono rifiutati.

**Aggiungerne una nel codice.** Una riga in [categorie.js](bozzetti/restyling/categorie.js), senza disegnare nulla: si sceglie un contenitore, un colore e un contenuto.
```
peperoncino|Peperoncino in polvere|D|700||peperoncin|vasetto #C92F1C/#2B2420 peperoncini
```
I contenitori sono 20 (vasetto, lattina, busta, flacone, surgelato…). Il contenuto è un simbolo o un'altra icona.

**Da fare nell'app**
| Cosa | Perché |
|---|---|
| Tabella delle categorie proprie, una per frigo, con gli stessi permessi dei prodotti | Chi condivide il frigo vede le stesse categorie |
| Chiave `mia` più 12 lettere | Il database accetta solo lettere minuscole, al massimo 30 |
| Rinominare ed eliminare da Profilo; eliminando, i prodotti passano ad "Altro" | Nel bozzetto si può solo creare |
| Aggiornare la prova "stessa risposta della 3.1" | Il riconoscimento ora è più preciso: "Prosciutto cotto" non è più solo "Salumi" |
| Caricare i disegni a parte | Circa 41 KB compressi in tutto, disegni ed elenco |

## 7. Componenti
| Uso | Fonte | Nota |
|---|---|---|
| Scelte, avanzamento a passi, caselle, quantità, messaggi | Arc UI, solo gratuiti | MIT, rispettano "riduci movimento" |
| Stati vuoti | Kokonut UI | MIT |
| Icona che passa dal ripiano alla finestra | Cult UI, `morph-surface` come riferimento | MIT, ma non gestisce "riduci movimento": da aggiungere |
| Grafico degli sprechi | Bklit, `bar-chart` | MIT. Pesante: circa 280 KB di sorgenti più d3. Si carica solo aprendo Profilo |
| Accesso | shadcnblocks, blocchi gratuiti come riferimento | |
| Skiper UI, Animmaster, Planes | Solo ispirazione | Licenza non trovata, o vieta la pubblicazione dei sorgenti |

- **Le finestre usano `<dialog>` del browser.** Quelle delle librerie si basano su Radix o Vaul, che inseriscono stili nella pagina: la politica di sicurezza dell'app (`style-src 'self'`) li blocca. Allentarla per una finestra non conviene.
- Si aggiunge una sola dipendenza per il movimento, `motion`. Icone solo quelle dell'app e Lucide: i pacchetti di icone delle librerie si sostituiscono.
- Ogni componente prende colori e misure dell'app. Le note di copyright restano.

## 8. Vincoli
Quelli del progetto 4.0: da 320 px senza scorrimento laterale, aree da toccare di almeno 44 px, contrasto AA, tastiera, testo al 200%, Chrome 111, Safari 16.4, Firefox 128. L'elenco con 300 prodotti deve restare entro 1 secondo.

## 9. Ordine dei lavori
1. Il tuo ok sulle due modifiche: dato.
2. L'altra sessione è ferma dopo il compito 8: due sessioni non scrivono insieme in `frontend/`.
3. Colori, testata, menu, pulsanti, finestra.
4. Accesso e porta. 5. Frigo. 6. Aggiungi. 7. Ricette, spesa, profilo.
8. Prove a tutte le dimensioni, revisione con `unslop-anything` e `impeccable`, Better Design se colleghi l'accesso.

I compiti del piano 4.0 che cambiano sono elencati all'inizio di [piano-restyling.md](piano-restyling.md).

## 10. Lasciato a chi costruisce
Curve e durate esatte entro i limiti della sezione 4, nomi dei file, disegno delle prove.
