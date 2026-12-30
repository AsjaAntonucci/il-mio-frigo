/* Bozzetto navigabile: dati finti, nessuna rete, niente viene salvato. */
(function () {
  const OGGI = '2026-12-30';
  const ms = d => Date.parse(d + 'T00:00:00Z'), tra = d => Math.round((ms(d) - ms(OGGI)) / 864e5);
  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  const corta = d => { const p = d.split('-'); return +p[2] + ' ' + MESI[p[1] - 1] + ' ' + p[0]; };
  const quando = d => { const n = tra(d); return n < 0 ? 'Scaduto da ' + -n + (n === -1 ? ' giorno' : ' giorni') : n === 0 ? 'Oggi' : n === 1 ? 'Domani' : n <= 14 ? 'Tra ' + n + ' giorni' : corta(d); };
  let n = 0; const P = (nome, marca, icona, scadenza, pezzi, posto, formato) => ({ id: ++n, nome, marca, icona, scadenza, pezzi, posto, formato });
  let prodotti = [
    P('Mozzarella', 'Vallelata', 'mozzarella', '2026-12-28', 1, 'Frigo', '125 g'), P('Petto di pollo', 'Aia', 'pollo', '2026-12-30', 1, 'Frigo', '400 g'),
    P('Zucchine', '', 'zucchine', '2026-12-31', 3, 'Frigo', ''), P('Spinaci', '', 'spinaci', '2026-12-31', 1, 'Frigo', '300 g'),
    P('Latte intero', 'Granarolo', 'latte', '2027-01-01', 2, 'Frigo', '1 l'), P('Uova', '', 'uova', '2027-01-02', 6, 'Frigo', ''),
    P('Ricotta', 'Santa Lucia', 'ricotta', '2027-01-03', 1, 'Frigo', '250 g'), P('Yogurt greco', 'Fage', 'yogurt', '2027-01-06', 2, 'Frigo', '150 g'),
    P('Prosciutto cotto', 'Rovagnati', 'salumi', '2027-01-08', 1, 'Frigo', '120 g'), P('Parmigiano Reggiano', '', 'formaggio', '2027-01-28', 1, 'Frigo', '300 g'),
    P('Piselli finissimi', 'Findus', 'surgelati', '2027-08-14', 1, 'Freezer', '450 g'), P('Passata di pomodoro', 'Mutti', 'passata', '2028-03-03', 3, 'Dispensa', '700 g'), P('Riso Carnaroli', 'Scotti', 'riso', '2028-05-20', 1, 'Dispensa', '1 kg')];
  let filtro = 'Tutto', testo = '', scelti = new Set(), timer;

  const h = (t, a, ...f) => { const e = document.createElement(t); for (const k in a || {}) { const v = a[k]; if (v === false || v == null) continue; if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (k === 'cls') e.className = v; else e.setAttribute(k, v === true ? '' : v); } f.flat(9).forEach(x => x != null && x !== false && e.append(x)); return e; };
  const icona = k => { const s = h('span', { cls: 'icona', 'aria-hidden': 'true' }); s.innerHTML = window.Icons(k); return s; };
  const linea = d => { const s = h('span', { 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' + d + '</svg>'; return s; };
  const VOCI = [['frigo', 'Frigo', '<rect x="5" y="2.500" width="14" height="19" rx="2"/><path d="M5 10h14M9 5.500v2M9 13v3.500"/>'], ['ricette', 'Ricette', '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h20M8 6.500c0-1.500 1.500-1.500 1.500-3M14 6.500c0-1.500 1.500-1.500 1.500-3"/>'], ['aggiungi', 'Aggiungi', '<path d="M12 4v16M4 12h16"/>'], ['spesa', 'Spesa', '<path d="M4 8h16l-1.500 12h-13zM8.500 8a3.500 3.500 0 0 1 7 0"/>'], ['profilo', 'Profilo', '<circle cx="12" cy="8" r="4"/><path d="M4.500 21a7.500 7.500 0 0 1 15 0"/>']];
  const bottone = (tipo, testo, vai) => typeof vai === 'string' ? h('a', { cls: 'bottone ' + tipo, href: vai }, testo) : h('button', { type: vai ? 'button' : 'submit', cls: 'bottone ' + tipo, onclick: vai }, testo);
  const azioni = (...x) => h('div', { cls: 'azioni' }, x);
  const testa = (t, s, ...x) => h('header', { cls: 'testa' }, h('div', {}, h('h1', {}, t), s && h('p', {}, s)), x);
  const visibili = () => prodotti.filter(p => (filtro === 'Tutto' || p.posto === filtro) && (p.nome + ' ' + p.marca).toLowerCase().includes(testo.toLowerCase())).sort((a, b) => a.scadenza < b.scadenza ? -1 : a.scadenza > b.scadenza ? 1 : a.nome.localeCompare(b.nome));
  const conta = (q, uno, piu) => q === 1 ? '1 ' + uno : q + ' ' + piu;

  const RIPIANI = [['scaduti', 'Scaduti', 'Da controllare o buttare', n => n < 0], ['presto', 'Scade presto', 'Entro 3 giorni', n => n >= 0 && n <= 3], ['avanti', 'Più avanti', 'Dopo 3 giorni', n => n > 3]];
  function scaffale(l) {
    const tutti = filtro === 'Tutto' && !testo;
    return h('div', {}, RIPIANI.map(([c, t, s, f]) => {
      const x = l.filter(p => f(tra(p.scadenza)));
      if (!x.length && !(tutti && c === 'presto')) return null;
      return h('section', { cls: 'ripiano ' + c }, h('header', {}, h('h2', {}, t), h('p', {}, x.length ? s : 'Niente nei prossimi 3 giorni')), x.length > 0 && h('ul', { cls: 'merce' }, x.map(p => {
        const g = tra(p.scadenza), sotto = [p.marca, p.pezzi > 1 && conta(p.pezzi, 'pezzo', 'pezzi')].filter(Boolean).join(', ');
        return h('li', {}, h('button', { type: 'button', cls: 'prodotto', onclick: () => dettaglio(p) }, icona(p.icona),
          h('span', { cls: 'costa' }, h('span', { cls: 'cartellino' + (g === 0 ? ' oggi' : '') }, g < 0 ? [h('span', { cls: 'solo-voce' }, 'Scaduto '), 'Da ' + conta(-g, 'giorno', 'giorni')] : quando(p.scadenza))),
          h('span', { cls: 'chi' }, h('strong', {}, p.nome), sotto && h('span', {}, sotto))));
      })));
    }));
  }
  const elenco = () => { const l = visibili(); return l.length ? scaffale(l) : h('p', {}, 'Nessun prodotto trovato. Cambia filtro o ricerca.'); };

  function frigo() {
    const scaduti = prodotti.filter(p => tra(p.scadenza) < 0).length, box = h('div', {}, elenco()), rifai = () => box.replaceChildren(elenco());
    return [testa('Frigo', conta(prodotti.length, 'prodotto', 'prodotti') + (scaduti ? ', ' + conta(scaduti, 'scaduto', 'scaduti') : '')),
      h('div', { cls: 'strumenti' }, h('input', { type: 'search', cls: 'cerca', 'aria-label': 'Cerca un prodotto', placeholder: 'Cerca un prodotto', value: testo, oninput: e => { testo = e.target.value; rifai(); } }),
        h('fieldset', { cls: 'filtri' }, h('legend', { cls: 'solo-voce' }, 'Mostra'), ['Tutto', 'Frigo', 'Freezer', 'Dispensa'].map(f => h('label', {}, h('input', { type: 'radio', name: 'filtro', checked: f === filtro, onchange: () => { filtro = f; rifai(); } }), h('span', {}, f))))), box];
  }
  function dettaglio(p) {
    const d = h('dialog', { 'aria-label': p.nome }), chiudi = () => { d.close(); };
    const togli = come => { chiudi(); const prima = prodotti.slice(); if (p.pezzi > 1) prodotti = prodotti.map(x => x.id === p.id ? Object.assign({}, x, { pezzi: x.pezzi - 1 }) : x); else prodotti = prodotti.filter(x => x.id !== p.id); mostra(); avvisa(p.nome + ': ' + come, () => { prodotti = prima; mostra(); }); };
    d.append(h('div', { cls: 'capo' }, icona(p.icona), h('div', {}, h('h2', {}, p.nome), p.marca && h('p', { cls: 'nota' }, p.marca))),
      h('dl', {}, h('dt', {}, 'Scadenza'), h('dd', {}, quando(p.scadenza) + (Math.abs(tra(p.scadenza)) <= 14 ? ', ' + corta(p.scadenza) : '')), h('dt', {}, 'Quantità'), h('dd', {}, p.pezzi), p.formato && [h('dt', {}, 'Formato'), h('dd', {}, p.formato)], h('dt', {}, 'Dove'), h('dd', {}, p.posto)),
      // Sempre gli stessi posti: a sinistra ciò che esce o toglie, a destra ciò che cambia o conferma.
      h('div', { cls: 'due' }, bottone('elimina', 'Buttato', () => togli('buttato')), bottone('modifica', 'Modifica', () => { chiudi(); bozza = Object.assign({}, p); location.hash = 'scheda'; }),
        bottone('', 'Chiudi', chiudi), bottone('conferma', 'Consumato', () => togli('consumato'))));
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  }
  function avvisa(t, annulla) { clearTimeout(timer); const m = document.getElementById('messaggio'); m.replaceChildren(h('span', {}, t)); if (annulla) m.append(bottone('modifica', 'Ripristina', () => { annulla(); m.hidden = true; })); m.hidden = false; timer = setTimeout(() => { m.hidden = true; }, 8000); }

  let bozza = null;
  const VUOTA = { nome: '', marca: '', icona: 'altro', scadenza: '2027-01-06', pezzi: 1, posto: 'Frigo', formato: '', descrizione: '' };
  const TROVATA = { nome: 'Spaghetti n. 5', marca: 'Barilla', icona: 'pasta', scadenza: '2028-11-29', pezzi: 1, posto: 'Dispensa', formato: '500 g', descrizione: 'Pasta di semola di grano duro', letto: true };
  function aggiungi() {
    let barre = '', x = 4; [2, 1, 3, 1, 1, 2, 1, 4, 2, 1, 1, 3, 2, 2, 1, 1, 4, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 1, 3].forEach((w, i) => { if (i % 2 === 0) barre += '<rect x="' + x + '" width="' + w * 2 + '" height="70"/>'; x += w * 2 + 1; });
    const c = h('span', { cls: 'codice' }); c.innerHTML = '<svg viewBox="0 0 ' + (x + 3) + ' 70" aria-hidden="true">' + barre + '</svg>8 076800 195057';
    const vai = b => { bozza = Object.assign({}, b); location.hash = 'scheda'; };
    return [testa('Aggiungi', 'Inquadra il codice a barre'), h('div', { cls: 'lettura' }, h('button', { type: 'button', cls: 'mirino', 'aria-label': 'Simula la lettura del codice a barre', onclick: () => vai(TROVATA) }, c), h('p', { cls: 'nota' }, 'Nel bozzetto la fotocamera è finta: tocca il riquadro per simulare la lettura.')), azioni(bottone('conferma', 'Aggiungi a mano', () => vai(VUOTA)))];
  }
  function scheda() {
    const b = bozza || Object.assign({}, VUOTA), campo = (t, i, s) => h('label', { cls: 'campo' }, h('span', {}, t), i, s && h('small', {}, s)), inp = (k, a) => h('input', Object.assign({ type: 'text', value: b[k] || '', name: k }, a));
    const CAT = { pasta: 'Pasta secca', altro: 'Altro', mozzarella: 'Formaggi freschi', pollo: 'Pollo e tacchino', zucchine: 'Zucchine', spinaci: 'Spinaci, bietole', latte: 'Latte', uova: 'Uova', ricotta: 'Ricotta', yogurt: 'Yogurt', salumi: 'Salumi', formaggio: 'Formaggio stagionato', surgelati: 'Surgelati', passata: 'Passata e pelati', riso: 'Riso' };
    const ic = h('div', {}, icona(b.icona)), f = h('form', { cls: 'scheda', onsubmit: e => { e.preventDefault(); const d = new FormData(f), p = Object.assign({}, b, { nome: d.get('nome').trim(), marca: d.get('marca').trim(), formato: d.get('formato'), pezzi: Math.max(1, +d.get('pezzi') || 1), posto: d.get('posto'), icona: d.get('icona'), scadenza: d.get('scadenza') }); prodotti = b.id ? prodotti.map(x => x.id === b.id ? p : x) : prodotti.concat(Object.assign(p, { id: ++n })); bozza = null; filtro = 'Tutto'; testo = ''; location.hash = 'frigo'; avvisa(p.nome + ' salvato'); } },
      h('div', { cls: 'capo' }, ic, h('p', {}, b.letto ? 'Prodotto trovato. Controlla la scadenza sulla confezione.' : b.id ? 'Modifica i dati e salva.' : 'Bastano nome e scadenza.')),
      campo('Nome', inp('nome', { required: true, maxlength: 120, autocomplete: 'off' })), campo('Marca', inp('marca')), campo('Descrizione', inp('descrizione')),
      h('div', { cls: 'coppia' }, campo('Categoria', h('select', { name: 'icona', onchange: e => ic.replaceChildren(icona(e.target.value)) }, Object.keys(CAT).map(k => h('option', { value: k, selected: k === b.icona }, CAT[k])))), campo('Formato', inp('formato', { placeholder: 'Per esempio 500 g' })), campo('Quantità', inp('pezzi', { type: 'number', min: 1, max: 99, inputmode: 'numeric' }))),
      h('fieldset', {}, h('legend', {}, 'Dove'), h('div', { cls: 'filtri' }, ['Frigo', 'Freezer', 'Dispensa'].map(p => h('label', {}, h('input', { type: 'radio', name: 'posto', value: p, checked: p === b.posto }), h('span', {}, p))))),
      campo('Scadenza', inp('scadenza', { type: 'date', required: true }), !b.id && 'Data stimata: controlla sulla confezione.'),
      azioni(bottone('annulla', 'Annulla', b.id ? '#frigo' : '#aggiungi'), bottone('conferma', 'Salva prodotto')));
    return [testa(b.id ? 'Modifica prodotto' : 'Nuovo prodotto'), f];
  }
  const RIC = [['Frittata di zucchine', 'Usa zucchine e uova', '20 minuti', 'zucchine'], ['Lasagne agli spinaci', 'Usa spinaci, latte e ricotta', '60 minuti', 'spinaci'], ['Risotto ai piselli', 'Usa riso e piselli', '30 minuti', 'riso']];
  const ricette = () => [testa('Ricette', 'Prima quelle che usano ciò che scade prima'), h('ul', { cls: 'elenco-ricette scelta' }, RIC.map(r => h('li', {}, h('label', { style: 'cursor:default' }, icona(r[3]), h('span', { cls: 'chi' }, h('strong', {}, r[0]), h('span', {}, r[1])), h('span', { cls: 'quando' }, r[2]))))), azioni(bottone('conferma', 'Crea una ricetta', '#crea'))];
  function crea() {
    const vai = bottone('conferma', '', () => { location.hash = 'ricetta'; }), segna = [], dice = () => { segna.forEach(f => f()); vai.textContent = scelti.size ? 'Crea con ' + conta(scelti.size, 'prodotto', 'prodotti') : 'Scegli un prodotto'; vai.disabled = !scelti.size; };
    const l = prodotti.slice().sort((a, b) => a.scadenza < b.scadenza ? -1 : 1), caselle = [];
    const voci = l => h('ul', { cls: 'scelta' }, l.map(p => { const no = tra(p.scadenza) < 0, c = h('input', { type: 'checkbox', disabled: no, checked: scelti.has(p.id), onchange: () => { c.checked ? scelti.add(p.id) : scelti.delete(p.id); dice(); } }); caselle.push([c, p]); return h('li', {}, h('label', { cls: no && 'spento' }, c, icona(p.icona), h('span', { cls: 'chi' }, h('strong', {}, p.nome), h('span', {}, no ? 'Non si può usare' : p.marca)), h('span', { cls: 'quando' + (no ? ' scaduto' : '') }, quando(p.scadenza)))); }));
    const lista = h('div', {}, [RIPIANI[1], RIPIANI[2], RIPIANI[0]].map(r => {
      const x = l.filter(p => r[3](tra(p.scadenza))); if (!x.length) return null;
      const elenco = voci(x), mie = caselle.filter(([, p]) => x.includes(p)), tutti = h('input', { type: 'checkbox', 'aria-label': 'Seleziona tutti: ' + r[1], onchange: () => { mie.forEach(([c, p]) => { c.checked = tutti.checked; tutti.checked ? scelti.add(p.id) : scelti.delete(p.id); }); dice(); } });
      segna.push(() => { const q = mie.filter(([c]) => c.checked).length; tutti.checked = q === mie.length; tutti.indeterminate = q > 0 && q < mie.length; });
      return h('section', { cls: 'gruppo' }, h('header', {}, h('h2', {}, r[1]), r[0] !== 'scaduti' && h('label', { cls: 'tutti' }, 'Seleziona tutti', tutti)), elenco);
    }));
    dice();
    return [testa('Crea una ricetta', 'Spunta i prodotti che vuoi usare'), lista,
      h('div', { cls: 'riga-comandi' }, h('div', { cls: 'coppia' }, h('label', { cls: 'campo' }, h('span', {}, 'Persone'), h('input', { type: 'number', min: 1, max: 8, value: 2 })), h('label', { cls: 'campo' }, h('span', {}, 'Tempo massimo'), h('select', {}, ['20 minuti', '30 minuti', '45 minuti', '60 minuti'].map((x, i) => h('option', { selected: i === 1 }, x))))), h('p', { cls: 'nota' }, 'Ti restano 2 ricette oggi.')), azioni(bottone('annulla', 'Annulla', '#ricette'), vai)];
  }
  function ricetta() {
    const ING = [['Zucchine', '2 medie', 'zucchine'], ['Uova', '4', 'uova'], ['Ricotta', '120 g', 'ricotta'], ['Parmigiano Reggiano', '30 g', 'formaggio']];
    const PASSI = [['Lava le zucchine, togli le estremità e tagliale a rondelle di 3 mm.', '5 minuti'], ['Scalda un cucchiaio d\'olio nella padella e cuoci le zucchine con un pizzico di sale.', '8 minuti, fiamma media. Pronte quando sono dorate ai bordi.'], ['Sbatti le uova con il parmigiano, sale e pepe.', '2 minuti'], ['Versa le uova sulle zucchine e distribuisci la ricotta a cucchiaiate.', '1 minuto'], ['Copri e cuoci finché la superficie non è più liquida.', '7 minuti, fiamma bassa'], ['Gira la frittata con il coperchio e completa la cottura.', '3 minuti. Il centro deve essere sodo.']];
    return [h('a', { cls: 'indietro', href: '#ricette' }, 'Torna alle ricette'), h('article', { cls: 'ricetta' }, h('div', { cls: 'capo-ricetta' }, testa('Frittata di zucchine e ricotta', 'Morbida al centro, pronta in padella senza accendere il forno.'), h('dl', { cls: 'tempi' }, [['Preparazione', '8 min'], ['Cottura', '18 min'], ['Persone', '2'], ['Difficoltà', 'Facile']].map(x => h('div', {}, h('dt', {}, x[0]), h('dd', {}, x[1]))))),
      h('div', { cls: 'ricetta-lato', style: 'display:grid;gap:28px' }, h('section', { cls: 'blocco' }, h('h2', {}, 'Ingredienti'), h('ul', { cls: 'ingredienti' }, ING.map(i => h('li', {}, icona(i[2]), h('span', {}, i[0]), h('b', {}, i[1])))), h('p', { cls: 'nota', style: 'margin-top:8px' }, 'In più: olio, sale e pepe.')), h('section', { cls: 'blocco' }, h('h2', {}, 'Cosa ti serve'), h('ul', { cls: 'utensili' }, ['Padella antiaderente da 24 cm con coperchio', 'Ciotola e forchetta', 'Tagliere e coltello'].map(u => h('li', {}, u))))),
      h('section', { cls: 'blocco' }, h('h2', {}, 'Procedimento'), h('ol', { cls: 'passaggi' }, PASSI.map(p => h('li', {}, h('p', {}, p[0]), h('small', {}, p[1])))), h('p', { style: 'margin-top:24px' }, 'Si conserva in frigo per un giorno, in un contenitore chiuso.'), h('p', { cls: 'nota', style: 'margin-top:8px' }, 'Creata con l\'AI: controlla allergeni e cottura. Nel bozzetto la ricetta è sempre questa.'))), azioni(bottone('modifica', 'Cambia prodotti', '#crea'))];
  }
  const fuori = t => () => [testa(t), h('p', {}, 'Questa sezione non fa parte del bozzetto. Avrà lo stesso stile.')];
  const PAGINE = { frigo, aggiungi, scheda, ricette, crea, ricetta, spesa: fuori('Spesa'), profilo: fuori('Profilo') }, SEZIONE = { scheda: 'aggiungi', crea: 'ricette', ricetta: 'ricette' };
  const main = h('main', { tabindex: '-1' }), nav = h('nav', { cls: 'nav', 'aria-label': 'Sezioni' }), guscio = h('div', { cls: 'guscio' }, nav, main);
  function mostra(cambiata) {
    const q = location.hash.slice(1), v = PAGINE[q] ? q : 'frigo', s = SEZIONE[v] || v;
    nav.replaceChildren(h('ul', {}, VOCI.map(x => h('li', {}, h('a', { href: '#' + x[0], cls: x[0] === 'aggiungi' && 'aggiungi', 'aria-current': x[0] === s && 'page' }, linea(x[2]), x[1])))));
    guscio.className = 'guscio' + (v === 'scheda' || v === 'crea' ? ' modulo' : ''); main.replaceChildren(...PAGINE[v]().filter(Boolean)); document.title = (main.querySelector('h1') || {}).textContent + ' | Il mio frigo';
    if (cambiata) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }
  document.body.append(guscio, h('div', { cls: 'messaggio', id: 'messaggio', role: 'status', hidden: true })); addEventListener('hashchange', () => mostra(true)); mostra();
})();
