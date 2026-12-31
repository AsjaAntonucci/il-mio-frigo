/* Parte prima dell'app. Sintassi vecchia apposta: deve funzionare anche nei browser che non reggono la 4.0. */
/* global window, document, location */
(function () {
  // I collegamenti creati dal tablet con la 3.1 puntano qui: li apre la 3.1, che ora sta in v3/.
  function collega() { if (location.hash.indexOf('#unisci=') === 0) location.replace('v3/' + location.hash); }
  collega();
  window.addEventListener('hashchange', collega);
  // Chrome, Edge e Android da 111, Safari e iPhone da 16.4, Firefox da 128.
  if (window.CSSPropertyRule && window.CSS && window.CSS.supports('color', 'color-mix(in oklch, red, red)')) return;
  window.addEventListener('DOMContentLoaded', function () {
    document.body.innerHTML = '<main><h1>Il mio frigo</h1><p>Questo browser è troppo vecchio per la versione nuova. Aggiorna il browser, oppure usa la versione 3.1.</p><p><a href="v3/">Apri la versione 3.1</a></p></main>';
  });
})();
