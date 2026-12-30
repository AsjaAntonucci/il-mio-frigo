# Piano
**Spec:** docs/progetto.md

## Attenzione a
- Mesi/anni e ora legale nel conto dei giorni -> date `AAAA-MM-GG`, calcolo in UTC.
- Date stampate parziali ("03/27") -> ultimo giorno del mese.
- Prodotto scaduto da consumare entro: mai proporlo in ricette.
- Prodotto sconosciuto o rete assente -> inserimento a mano, mai blocco.
- Nomi/marche presi da internet -> sempre inseriti come testo, mai HTML.

## Passi
1. `app/js/core.js` (logica pura, `window.Core` / module.exports) + `test/core.test.js`:
   `addDays, daysBetween, parsePrintedDate(text, today), guessCategory(tags,name), suggestExpiry(cat, place, today), status(item,today), dueAlerts(items, seen, today), rankRecipes(recipes, items, today), validEan(code)`.
2. `app/js/recipes.js`: categorie e ricette.
3. `app/index.html`, `app/style.css`, `app/js/app.js`: schermate, dati in localStorage.
   Ponte Android: `window.Android.scanBarcode()`, `scanDate()`, `setAlerts(json)`; risposte `window.onBarcode(code)`, `window.onDateText(text)`.
4. Prova nel browser: aggiunta, pop-up, ricette, uscita, spesa, riavvio.
5. `android/`: guscio, scansione, lettura data, notifica giornaliera, APK, prova su emulatore/tablet.
