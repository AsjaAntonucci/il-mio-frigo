/* Data di scadenza scritta con i soli numeri. Regole pure: niente schermo. */
(function (root) {
  const due = n => String(n).padStart(2, '0');
  const ms = d => Date.parse(d + 'T00:00:00Z');
  const tra = (da, a) => Math.round((ms(a) - ms(da)) / 864e5);
  const aggiungi = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
  const data = (a, m, g) => {
    const d = new Date(Date.UTC(a, m - 1, g));
    return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === g ? `${a}-${due(m)}-${due(g)}` : null;
  };
  const fineMese = (a, m) => (m >= 1 && m <= 12 ? new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) : null);

  /** { data, mese } se si capisce, { attesa: true } se mancano cifre, { errore: true } se non è una data. */
  function leggi(testo) {
    const c = testo.replace(/\D/g, ''), n = (a, b) => +c.slice(a, b);
    if (c.length === 8) { const d = data(n(4, 8), n(2, 4), n(0, 2)); return d && n(4, 6) === 20 ? { data: d } : { errore: true }; }
    if (c.length !== 6) return c.length > 8 ? { errore: true } : { attesa: true };
    // "112028": 20 non è un mese, quindi sulla confezione ci sono solo mese e anno.
    if (n(2, 4) === 20) { const d = fineMese(n(2, 6), n(0, 2)); return d ? { data: d, mese: true } : { errore: true }; }
    const d = data(2000 + n(4, 6), n(2, 4), n(0, 2));
    if (!d) return { errore: true };
    // "311220" è l'inizio di "31122028".
    return n(4, 6) === 20 ? { attesa: true } : { data: d };
  }

  /** Mette le barre mentre si scrive. "1/2/27" diventa "01/02/27". */
  function componi(testo) {
    const t = testo.replace(/^(\d)[^\d]/, '0$1/').replace(/^(\d\d)[^\d](\d)[^\d]/, '$1/0$2/');
    const c = t.replace(/\D/g, '').slice(0, 8);
    if (c.length === 6 && c.slice(2, 4) === '20') return c.slice(0, 2) + '/' + c.slice(2);
    return [c.slice(0, 2), c.slice(2, 4), c.slice(4)].filter(Boolean).join('/');
  }
  const scrivi = d => d.split('-').reverse().join('/');

  const api = { leggi, componi, scrivi, tra, aggiungi };
  if (typeof module !== 'undefined') module.exports = api; else root.Scadenza = api;
})(this);
