# Migrazioni dell'archivio

`../schema.sql` è lo schema della 3.0. Le migrazioni si applicano dopo, nell'ordine di questa pagina, anche su un archivio nuovo.

Le tabelle della 4.0 stanno in `../migrations/`, la cartella che usa lo strumento di Supabase. **Non sono ancora applicate in produzione.**

| Migrazione | Stato in produzione | Annulla |
|---|---|---|
| [r15-limite-creazione.sql](r15-limite-creazione.sql) | applicata il 2026-12-30 | [r15-torna-indietro.sql](r15-torna-indietro.sql) |

## R15: limite alla creazione dei frighi

| | Prima | Dopo |
|---|---|---|
| Creazioni per rete | senza limite | 20 in 24 ore (IPv6: per blocco /48) |
| Chi arriva senza indirizzo riconoscibile | senza limite | 100 in 24 ore, tutti insieme |
| Frighi in totale | 200 | 2000 |
| Frighi mai usati | restano per sempre | tolti dopo 2 giorni, alla creazione successiva |

"Mai usato" vuol dire: nessun dato mai inviato, un solo dispositivo, fermo da due giorni, nessun invito aperto. Un frigo con almeno un prodotto inviato, o con due dispositivi, non si tocca mai.

**App 3.0 e 3.1:** nessun aggiornamento necessario. Chi supera il limite vede "Internet non risponde. Controlla la connessione e riprova.", lo stesso messaggio che oggi compare al tetto dei 200. Chi aveva condiviso un frigo vuoto e torna dopo più di due giorni può leggere "Questo dispositivo è stato scollegato": i suoi prodotti restano, basta condividere di nuovo.

### Provare in locale
```
npm install
npm run test:archivio
```
Avvia un PostgreSQL temporaneo su questo computer e alla fine lo cancella. Non usa la rete né l'archivio vero.

### Applicare
Nel progetto Supabase "Il mio frigo", pagina **SQL Editor**. Le app possono restare in uso.

1. Guardare cosa toglierà la pulizia (sola lettura):
   ```sql
   select count(*) as frighi,
     count(*) filter (where k.rev = 0
       and (select count(*) from frigo.dispositivo v where v.casa = k.id) <= 1
       and not exists (select 1 from frigo.dispositivo v where v.casa = k.id and v.visto > now() - interval '2 days')
       and not exists (select 1 from frigo.invito i where i.casa = k.id and i.scade > now())) as mai_usati
   from frigo.casa k;
   ```
2. Incollare ed eseguire tutto `r15-limite-creazione.sql`. O passa per intero o non cambia nulla. Si può ripetere.
3. Dal computer: `npm run test:sync` (crea un frigo di prova e lo cancella; conta come una creazione).
4. Controllare che l'indirizzo arrivi davvero al database:
   ```sql
   select chi = 'ignoto' as senza_indirizzo, n, inizio from frigo.creazioni;
   ```
   Deve esserci una riga con `senza_indirizzo = false`. Se è `true`, Supabase non passa `cf-connecting-ip`: il limite funziona lo stesso, ma è comune a tutti (100 al giorno). In quel caso conviene tornare indietro e rivedere `frigo.rete()`.
5. Segnare qui sopra "applicata" con la data, e R15 come ✅ nel [piano](../../docs/piano-modifiche.md).

### Tornare indietro
Eseguire `r15-torna-indietro.sql` nella stessa pagina. `frigo_crea` torna identica a prima e i frighi restano. Due avvertenze:
- i frighi mai usati già tolti non tornano (erano vuoti);
- torna anche il tetto di 200: se nel frattempo i frighi sono di più, non se ne possono creare altri.

### Cosa non risolve
- Chi crea un frigo e ci scrive un dato finto lo rende "usato", quindi non viene tolto. Da una sola rete servono circa 100 giorni per arrivare a 2000, non più pochi secondi; da molte reti insieme si fa prima.
- Il limite riguarda la creazione, non lo spazio: un frigo può contenere fino a 50.000 record, come oggi.

### Riservatezza
L'indirizzo non si conserva: in `frigo.creazioni` c'è la sua impronta SHA-256, cancellata alla prima creazione dopo 24 ore. Un'impronta di un indirizzo IPv4 si può indovinare provandoli tutti, quindi va trattata come un dato personale: la tabella non è raggiungibile dall'esterno.
