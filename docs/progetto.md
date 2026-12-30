# Frigo smart: progetto (approvato in chat il 2026-12-30)

**Scopo:** usare un vecchio tablet Android come pannello del frigo, per sprecare meno cibo.

**Fa**
- Scansione del codice a barre: nome, marca e foto da Open Food Facts. I prodotti già visti funzionano anche senza internet.
- Il codice a barre NON contiene la scadenza: l'app propone una data tipica, da confermare, correggere o leggere fotografando la data stampata.
- Data di inserimento automatica. Aggiunta rapida a icone per prodotti senza codice.
- Elenco per scadenza (verde/giallo/rosso), diviso in frigo, freezer, dispensa.
- Pop-up a 3 giorni, 1 giorno, giorno stesso (e per gli scaduti), con idee d'uso.
- Ricettario italiano incluso, ordinato in base a ciò che scade prima.
- Consumato/Buttato, lista della spesa, conteggio sprechi. Dati sul dispositivo e, se si collegano più dispositivi, anche online ma cifrati.

**Non fa:** sensori, temperatura, riconoscimento automatico di ciò che esce, account.

**Approcci**
1. Sito/PWA: niente installazione, ma fotocamera e avvisi inaffidabili su browser vecchi.
2. App tutta nativa: ottima, ma non provabile finché non c'è l'SDK.
3. **Scelto (decisione tecnica di Claude):** schermate web locali in un guscio Android nativo, che fornisce scansione, lettura data e notifiche.

**Vincoli:** testi in italiano; JS/CSS prudenti per WebView vecchie (niente `?.`, `??`, `gap` nei flex); nessuna libreria esterna a runtime.
