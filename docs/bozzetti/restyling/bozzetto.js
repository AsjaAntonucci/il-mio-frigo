/* Bozzetto navigabile del restyling: dati finti, nessuna rete, niente viene salvato. */
(function () {
  'use strict';
  const S = window.Scadenza, OGGI = '2026-12-30';
  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  const LUNGHI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const conta = (q, uno, piu) => (q === 1 ? '1 ' + uno : q + ' ' + piu);
  const giorni = d => S.tra(OGGI, d);
  const corta = d => { const [a, m, g] = d.split('-'); return +g + ' ' + MESI[m - 1] + ' ' + a; };
  const estesa = d => { const [a, m, g] = d.split('-'); return +g + ' ' + LUNGHI[m - 1] + ' ' + a; };
  const quando = d => { const n = giorni(d); return n < 0 ? 'Scaduto da ' + conta(-n, 'giorno', 'giorni') : n === 0 ? 'Oggi' : n === 1 ? 'Domani' : n <= 14 ? 'Tra ' + n + ' giorni' : corta(d); };
  /** Sul ripiano: il giorno per l'anno che viene, il mese e l'anno per le date lontane. La data intera è nel dettaglio. */
  const breve = d => { const n = giorni(d), [a, m, g] = d.split('-'); return n <= 14 ? quando(d) : n < 300 ? +g + ' ' + MESI[m - 1] : MESI[m - 1] + ' ' + a; };
  const gruppo = d => { const n = giorni(d); return n < 0 ? 'scaduti' : n <= 3 ? 'presto' : 'avanti'; };

  /* ---- Dati finti ---- */
  let conto = 0;
  const P = (nome, marca, icona, scadenza, pezzi, posto, formato) => ({ id: 'p' + ++conto, nome, marca, icona, scadenza, pezzi, posto, formato });
  let prodotti = [
    P('Mozzarella', 'Vallelata', 'mozzarella', '2026-12-28', 1, 'Frigo', '125 g'), P('Petto di pollo', 'Aia', 'pollo', '2026-12-30', 1, 'Frigo', '400 g'),
    P('Zucchine', '', 'zucchine', '2026-12-31', 3, 'Frigo', ''), P('Spinaci', '', 'spinaci', '2026-12-31', 1, 'Frigo', '300 g'),
    P('Latte intero', 'Granarolo', 'latte', '2027-01-01', 2, 'Frigo', '1 l'), P('Uova', '', 'uova', '2027-01-02', 6, 'Frigo', ''),
    P('Ricotta', 'Santa Lucia', 'ricotta', '2027-01-03', 1, 'Frigo', '250 g'), P('Yogurt greco', 'Fage', 'yogurt', '2027-01-06', 2, 'Frigo', '150 g'),
    P('Prosciutto cotto', 'Rovagnati', 'prosciuttocotto', '2027-01-08', 1, 'Frigo', '120 g'), P('Parmigiano Reggiano', '', 'formaggio', '2027-01-28', 1, 'Frigo', '300 g'),
    P('Piselli finissimi', 'Findus', 'pisellisurgelati', '2027-08-14', 1, 'Freezer', '450 g'), P('Passata di pomodoro', 'Mutti', 'passata', '2028-03-03', 3, 'Dispensa', '700 g'), P('Riso Carnaroli', 'Scotti', 'riso', '2028-05-20', 1, 'Dispensa', '1 kg')];
  let spesa = [['Pane', 'pane'], ['Latte intero', 'latte'], ['Mele', 'mele'], ['Caffè macinato', 'caffe'], ['Pomodori', 'pomodori'], ['Detersivo piatti', 'piatti']].map((x, i) => ({ id: 's' + i, nome: x[0], icona: x[1], presa: i === 3 }));
  const C = window.Categorie, CAT = C.tutte, indovina = C.indovina;
  const CASI = {
    trovato: { codice: '8 076800 195057', dove: 'database', nome: 'Spaghetti n. 5', marca: 'Barilla', formato: '500 g', icona: 'spaghetti', posto: 'Dispensa' },
    incompleto: { codice: '8 001234 567893', dove: 'archivio', nome: 'Ceci lessati', marca: '', formato: '', icona: 'ceci', posto: 'Dispensa' },
    sconosciuto: { codice: '8 009876 543211', dove: 'nessuno', nome: '', marca: '', formato: '', icona: 'altro', posto: 'Frigo' },
    fermo: { codice: '8 076800 195057', dove: 'fermo' }
  };

  /* ---- Attrezzi ---- */
  const h = (t, a, ...f) => { const e = document.createElement(t); for (const k in a || {}) { const v = a[k]; if (v === false || v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'cls') e.className = v; else e.setAttribute(k, v === true ? '' : v); } f.flat(9).forEach(x => x != null && x !== false && e.append(x)); return e; };
  const icona = k => { const s = h('span', { cls: 'icona', 'aria-hidden': 'true' }); s.innerHTML = window.Icons(k); return s; };
  const TRATTI = { frigo: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M5 10h14M9 5.500v2M9 13v3.500"/>', ricette: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h20M8 6.500c0-1.500 1.500-1.500 1.500-3M14 6.500c0-1.500 1.500-1.500 1.500-3"/>', aggiungi: '<path d="M12 4v16M4 12h16"/>', spesa: '<path d="M4 8h16l-1.500 12h-13zM8.500 8a3.500 3.500 0 0 1 7 0"/>', profilo: '<circle cx="12" cy="8" r="4"/><path d="M4.500 21a7.500 7.500 0 0 1 15 0"/>', cerca: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', spunta: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', giu: '<path d="m6 9 6 6 6-6"/>', meno: '<path d="M5 12h14"/>', croce: '<path d="M7 7l10 10M17 7 7 17"/>', calendario: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', avanti: '<path d="m9 6 6 6-6 6"/>' };
  const linea = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'linea'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = TRATTI[k]; return s; };
  const bottone = (tipo, testo, vai, a) => (typeof vai === 'string' ? h('a', { cls: 'bottone ' + tipo, href: vai, ...a }, testo) : h('button', { type: vai ? 'button' : 'submit', cls: 'bottone ' + tipo, onclick: vai, ...a }, testo));
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ARRIVO = 'cubic-bezier(.16, 1, .3, 1)';
  /** Con "riduci movimento" resta solo la dissolvenza, se c'è. */
  const muovi = (el, passi, ms, altro) => {
    if (calmo()) { if (!passi.some(p => 'opacity' in p)) return Promise.resolve(); passi = passi.map(p => ({ opacity: p.opacity ?? 1 })); ms = 120; altro = {}; }
    return el.animate(passi, { duration: ms, easing: ARRIVO, ...altro }).finished.catch(() => {});
  };
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  let nomi = 0;
  function campo(etichetta, ingresso, aiuto) {
    const id = 'c' + ++nomi; ingresso.id = id;
    const err = h('p', { cls: 'errore', id: id + 'e', hidden: true });
    const box = h('div', { cls: 'campo' }, h('label', { for: id }, etichetta), ingresso, err, aiuto && h('p', { cls: 'tenue piccolo' }, aiuto));
    box.errore = t => { err.textContent = t || ''; err.hidden = !t; if (t) { ingresso.setAttribute('aria-invalid', 'true'); ingresso.setAttribute('aria-describedby', id + 'e'); } else { ingresso.removeAttribute('aria-invalid'); ingresso.removeAttribute('aria-describedby'); } };
    ingresso.addEventListener('input', () => box.errore(''));
    box.ingresso = ingresso; return box;
  }
  function scelta(legenda, voci, valore, cambia) {
    const nome = 'g' + ++nomi, f = h('fieldset', { cls: 'scelta', 'aria-label': legenda });
    const segna = v => f.style.setProperty('--i', voci.indexOf(v));
    f.style.setProperty('--n', voci.length); segna(valore);
    voci.forEach(v => f.append(h('label', {}, h('input', { type: 'radio', name: nome, value: v, checked: v === valore, onchange: () => { segna(v); cambia(v); } }), h('span', {}, v))));
    f.imposta = v => { f.querySelector('[value="' + v + '"]').checked = true; segna(v); };
    return f;
  }
  function passo(etichetta, valore, min, max, cambia) {
    const out = h('output', { 'aria-live': 'polite' }, valore);
    const vai = d => { valore = Math.min(max, Math.max(min, valore + d)); out.textContent = valore; meno.disabled = valore === min; piu.disabled = valore === max; muovi(out, [{ transform: `translateY(${d * 10}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 180); cambia(valore); };
    const meno = h('button', { type: 'button', 'aria-label': etichetta + ': uno in meno', disabled: valore === min, onclick: () => vai(-1) }, linea('meno'));
    const piu = h('button', { type: 'button', 'aria-label': etichetta + ': uno in più', disabled: valore === max, onclick: () => vai(1) }, linea('aggiungi'));
    return h('div', { cls: 'campo' }, h('span', { cls: 'etichetta' }, etichetta), h('div', { cls: 'passo' }, meno, out, piu));
  }

  /* ---- Movimento dei ripiani ---- */
  const posti = box => new Map([...box.querySelectorAll('[data-id]')].map(e => [e.dataset.id, e.getBoundingClientRect()]));
  /** Chi c'era scorre al posto nuovo, chi arriva si posa dall'alto e riceve il cartellino. */
  function riordina(box, prima) {
    let nuovi = 0;
    box.querySelectorAll('[data-id]').forEach(e => {
      const a = prima.get(e.dataset.id), b = e.getBoundingClientRect();
      if (a) { const x = a.left - b.left, y = a.top - b.top; if (x || y) muovi(e, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], 380); }
      else posa(e, nuovi++);
    });
  }
  function posa(e, n) {
    const ic = e.querySelector('.icona'), ct = e.querySelector('.cartellino'), delay = Math.min(n, 5) * 60;
    if (ic) muovi(ic, [{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'translateY(0) scale(1.05,.94)', opacity: 1, offset: .72 }, { transform: 'none', opacity: 1 }], 420, { delay, fill: 'backwards', easing: 'cubic-bezier(.4,0,.6,1)' });
    if (ct) muovi(ct, [{ transform: 'perspective(200px) rotateX(-90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, { delay: delay + 280, fill: 'backwards' });
  }

  /* ---- Ripiani ---- */
  const RIPIANI = [['scaduti', 'Scaduti', 'Da controllare o buttare'], ['presto', 'Scade presto', 'Entro 3 giorni'], ['avanti', 'Più avanti', 'Dopo 3 giorni']];
  function cartellino(d, intera) {
    const n = giorni(d);
    return h('span', { cls: 'cartellino' + (n === 0 ? ' oggi' : n < 0 ? ' scaduto' : '') }, n < 0 ? [h('span', { cls: 'voce' }, 'Scaduto '), 'Da ' + conta(-n, 'giorno', 'giorni')] : intera ? quando(d) : breve(d));
  }
  function ripiani(lista, voce, opz = {}) {
    return RIPIANI.map(([c, titolo, nota]) => {
      const x = lista.filter(p => gruppo(p.scadenza) === c).sort((a, b) => a.scadenza.localeCompare(b.scadenza) || a.nome.localeCompare(b.nome));
      if (!x.length && !(opz.tutti && c === 'presto')) return null;
      return h('section', { cls: 'ripiano ' + c }, h('header', {}, h('h2', {}, titolo), h('p', {}, x.length ? (opz.nota && opz.nota[c]) || nota : 'Niente nei prossimi 3 giorni')), x.length > 0 && h('ul', { cls: 'merce' }, x.map(p => h('li', { 'data-id': p.id }, voce(p)))));
    });
  }
  const inPiedi = (p, extra) => [extra, h('span', { cls: 'poggia' }, icona(p.icona)), h('span', { cls: 'costa' }, cartellino(p.scadenza)), h('span', { cls: 'chi' }, h('strong', {}, p.nome), h('span', {}, [p.marca, p.pezzi > 1 && conta(p.pezzi, 'pezzo', 'pezzi')].filter(Boolean).join(', ')), p.stimata && h('span', {}, 'Data stimata'))];

  /* ---- Finestra ---- */
  const largo = () => matchMedia('(min-width: 768px)').matches;
  /** L'icona passa dal ripiano alla finestra. Vola una copia sopra tutto, perché la finestra taglia ciò che esce dai suoi bordi. */
  function vola(ic, da, a) {
    const c = ic.cloneNode(true); if (calmo() || !c.showPopover) return;
    c.className = 'icona volo'; c.popover = 'manual'; c.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
    document.body.append(c); c.showPopover(); ic.style.visibility = 'hidden';
    muovi(c, [{ transform: `translate(${da.left - a.left}px,${da.top - a.top}px) scale(${da.width / a.width})` }, { transform: 'none' }], 380).then(() => { c.remove(); ic.style.visibility = ''; });
  }
  function finestra(titolo, { chiusa } = {}) {
    const d = h('dialog', { 'aria-label': titolo }), pila = [];
    d.riempi = (...x) => {
      const prima = d.open ? d.getBoundingClientRect().height : 0; pila.length = 0; d.classList.remove('alta'); d.replaceChildren(...x.flat().filter(Boolean)); d.scrollTop = 0;
      if (!prima) return;
      const y = d.getBoundingClientRect().height - prima;
      if (!largo() && y) muovi(d, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], 340);
      [...d.children].forEach(e => muovi(e, [{ opacity: 0 }, { opacity: 1 }], 220));
    };
    d.apri = da => {
      document.body.append(d); d.showModal();
      const ic = da && d.querySelector('.vetrina .icona'), b = ic && ic.getBoundingClientRect(), y = largo() ? 24 : d.getBoundingClientRect().height;
      muovi(d, [{ transform: `translateY(${y}px)`, opacity: largo() ? 0 : 1 }, { transform: 'none', opacity: 1 }], 380);
      if (b) vola(ic, da, b);
    };
    d.chiudi = async () => { if (!d.open) return; await muovi(d, [{ transform: 'none', opacity: 1 }, { transform: `translateY(${largo() ? 16 : d.offsetHeight}px)`, opacity: largo() ? 0 : 1 }], 200, { easing: 'cubic-bezier(.4,0,1,1)' }); d.close(); };
    /** Una schermata sopra quella aperta, nella stessa finestra: sotto resta tutto com'era, anche ciò che è già scritto. */
    d.vai = (nome, vista) => {
      pila.push({ vista, sotto: [...d.children].filter(e => !e.hidden), y: d.scrollTop, fuoco: document.activeElement, nome: d.getAttribute('aria-label') });
      pila.at(-1).sotto.forEach(e => { e.hidden = true; }); d.append(vista); d.classList.add('alta'); d.setAttribute('aria-label', nome); d.scrollTop = 0;
      vista.querySelector('[data-fuoco]').focus({ preventScroll: true }); muovi(vista, [{ transform: 'translateX(28px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
    };
    d.torna = () => {
      const x = pila.pop(); x.vista.remove(); x.sotto.forEach(e => { e.hidden = false; }); d.classList.toggle('alta', pila.length > 0); d.setAttribute('aria-label', x.nome); d.scrollTop = x.y;
      x.fuoco.focus({ preventScroll: true }); x.sotto.forEach(e => muovi(e, [{ transform: 'translateX(-20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220));
    };
    const esci = e => { e.preventDefault(); if (pila.length) d.torna(); else d.chiudi(); };
    d.addEventListener('cancel', esci); d.addEventListener('keydown', e => { if (e.key === 'Escape') esci(e); });
    d.addEventListener('close', () => { d.remove(); if (chiusa) chiusa(); });
    return d;
  }
  function vetrina(p) {
    const box = h('div', { cls: 'vetrina' }), posto = h('div', { cls: 'poggia' }), costa = h('div', { cls: 'costa' }), chi = h('div', {});
    box.aggiorna = q => {
      p = q; box.className = 'vetrina ' + (p.scadenza ? gruppo(p.scadenza) : '');
      if (posto.dataset.k !== p.icona) { posto.dataset.k = p.icona; posto.replaceChildren(icona(p.icona)); }
      chi.replaceChildren(h('h2', { tabindex: '-1', autofocus: true }, p.nome || 'Nuovo prodotto'), h('p', {}, [p.marca, p.formato].filter(Boolean).join(', ')));
      const t = p.scadenza || '';
      if (costa.dataset.d !== t) { costa.dataset.d = t; const c = t ? cartellino(t, true) : h('span', { cls: 'cartellino vuoto' }, 'Scadenza?'); costa.replaceChildren(c); if (t && box.isConnected) muovi(c, [{ transform: 'perspective(200px) rotateX(-90deg)' }, { transform: 'none' }], 260); }
    };
    box.append(h('div', { cls: 'sopra' }, posto, chi), costa); box.aggiorna(p); return box;
  }

  /* ---- Categorie: scelta con ricerca, e una nuova ---- */
  /** Le frecce si muovono tra le caselle come si vedono; se in quella direzione non c'è niente, la pagina scorre da sé. */
  function frecce(box) {
    const DIR = { ArrowRight: ['left', 'right', 'top', 'bottom', 1], ArrowLeft: ['right', 'left', 'top', 'bottom', -1], ArrowDown: ['top', 'bottom', 'left', 'right', 1], ArrowUp: ['bottom', 'top', 'left', 'right', -1] };
    box.addEventListener('keydown', e => {
      const v = DIR[e.key], ora = e.target; if (!v || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || ora.getAttribute('role') !== 'option') return;
      const [vicino, lontano, da, a, segno] = v, r = ora.getBoundingClientRect(); let meglio = null, voto = Infinity;
      for (const x of box.querySelectorAll('[role=option]')) {
        if (x === ora) continue; const q = x.getBoundingClientRect(), vuoto = (q[vicino] - r[lontano]) * segno; if (!q.width || vuoto < -2) continue;
        const allineata = q[da] < r[a] - 2 && q[a] > r[da] + 2, lato = Math.abs(q[da] + q[a] - r[da] - r[a]) / 2, n = allineata ? vuoto + lato / 1e3 : 1e6 + vuoto + 2 * lato;
        if (n < voto) { voto = n; meglio = x; }
      }
      // A destra e a sinistra si resta sulla riga; in su e in giù si può cambiare colonna.
      if (!meglio || (voto >= 1e6 && (da === 'top'))) return;
      e.preventDefault(); ora.tabIndex = -1; meglio.tabIndex = 0; meglio.focus({ preventScroll: true }); meglio.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
  /** Elenco di tutte le categorie, divise per reparto. Con soloIcone serve a scegliere il disegno di una categoria nuova. */
  function elencoCategorie(d, { titolo, scelta: ora, nome = '', scegli, soloIcone }) {
    const casella = (v, k = 0) => h('button', { type: 'button', role: 'option', cls: 'casella', 'data-k': v.chiave, 'aria-selected': String(v.chiave === ora), tabindex: '-1', onclick: () => scegli(v.chiave) }, icona(v.chiave), h('span', {}, v.nome), v.chiave === ora && h('span', { cls: 'spunta' }, linea('spunta')));
    const box = h('div', { cls: 'categorie', role: 'listbox', 'aria-label': titolo }), dice = h('p', { cls: 'voce', role: 'status' }), salti = h('div', { cls: 'salti', role: 'group', 'aria-label': 'Vai al reparto' });
    const parte = (t, l) => { const id = 'r' + ++nomi, x = h('section', { role: 'group', 'aria-labelledby': id, 'data-reparto': t, style: '--caselle:' + l.length }, h('h3', { id }, t), h('div', { cls: 'caselle' }, l.map(casella))); return x; };
    const ingresso = h('input', { type: 'search', 'aria-label': 'Cerca una categoria', placeholder: 'Cerca, per esempio pesto', autocomplete: 'off', enterkeyhint: 'search', oninput: () => riempi(), onkeydown: e => {
      const prima = box.querySelector('[role=option]'); if (!prima) return;
      if (e.key === 'Enter' && ingresso.value.trim()) { e.preventDefault(); prima.click(); } else if (e.key === 'ArrowDown') { e.preventDefault(); const x = box.querySelector('[tabindex="0"]') || prima; x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest' }); }
    } });
    const riempi = () => {
      const q = ingresso.value.trim(), tutte = Object.values(CAT); let parti;
      if (q) { const l = C.cerca(q); parti = l.length ? [parte(conta(l.length, soloIcone ? 'icona trovata' : 'categoria trovata', soloIcone ? 'icone trovate' : 'categorie trovate'), l)] : []; dice.textContent = l.length ? '' : 'Nessun risultato'; if (l.length) dice.textContent = parti[0].dataset.reparto; }
      else {
        const vicine = nome ? C.simili(nome).slice(0, 6) : []; dice.textContent = '';
        parti = [vicine.length > 0 && parte('Adatte a ' + nome, vicine), ...C.reparti.map(r => { const l = tutte.filter(v => v.reparto === r && !(soloIcone && v.mia)); return l.length > 0 && parte(r, l); })].filter(Boolean);
      }
      box.replaceChildren(...parti); box.hidden = !parti.length; niente.hidden = parti.length > 0; salti.hidden = !!q;
      if (!parti.length) niente.replaceChildren(h('h3', {}, soloIcone ? 'Nessuna icona trovata' : 'Nessuna categoria trovata'), h('p', {}, soloIcone ? 'Prova con una parola più semplice.' : 'Prova con un\'altra parola, oppure creala.'), soloIcone ? '' : bottone('conferma', 'Crea "' + q + '"', () => nuovaCategoria(d, q, scegli)));
      const x = box.querySelector('[aria-selected=true]') || box.querySelector('[role=option]'); if (x) x.tabIndex = 0;
      if (q) d.scrollTop = 0;
    };
    const niente = h('div', { cls: 'niente', hidden: true });
    C.reparti.filter(r => Object.values(CAT).some(v => v.reparto === r && !(soloIcone && v.mia))).forEach(r => salti.append(h('button', { type: 'button', onclick: () => { const x = box.querySelector(`[data-reparto="${r}"]`); x.scrollIntoView({ block: 'start' }); const o = x.querySelector('[role=option]'); box.querySelectorAll('[tabindex="0"]').forEach(e => { e.tabIndex = -1; }); o.tabIndex = 0; o.focus({ preventScroll: true }); } }, r)));
    frecce(box);
    const mouse = matchMedia('(pointer: fine)').matches, t = h('h2', { tabindex: '-1' }, titolo); (mouse ? ingresso : t).dataset.fuoco = '';
    const vista = h('div', { cls: 'vista' }, h('div', { cls: 'vista-testa' }, t, h('div', { cls: 'cerca' }, linea('cerca'), ingresso), salti, dice), h('div', { cls: 'f-corpo' }, niente, box),
      h('div', { cls: 'f-azioni' }, bottone('', 'Indietro', () => d.torna()), !soloIcone && bottone('', 'Nuova categoria', () => nuovaCategoria(d, ingresso.value.trim(), scegli))));
    riempi(); d.vai(titolo, vista);
  }
  function nuovaCategoria(d, nome, scegli) {
    const b = { nome: nome && nome[0].toUpperCase() + nome.slice(1), icona: 'altro', posto: 'Frigo', giorni: 7 }; let iconaMia = false, postoMio = false, giorniMiei = false;
    const quadro = h('span', { cls: 'icona grande' }), gg = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', value: b.giorni, oninput: () => { giorniMiei = true; b.giorni = +gg.value; } });
    const dove = scelta('Dove si tiene di solito', ['Frigo', 'Freezer', 'Dispensa'], b.posto, x => { b.posto = x; postoMio = true; });
    const disegna = () => quadro.replaceChildren(icona(b.icona));
    const proponi = () => { const v = C.simili(b.nome)[0]; if (!v) return disegna(); if (!iconaMia) b.icona = v.chiave; if (!postoMio) { b.posto = v.posto; dove.imposta(v.posto); } if (!giorniMiei) { b.giorni = v.posto === 'Freezer' ? v.freezer : v.giorni; gg.value = b.giorni; } disegna(); };
    const cn = campo('Nome', h('input', { type: 'text', value: b.nome, maxlength: 40, autocomplete: 'off', 'data-fuoco': '', oninput: e => { b.nome = e.target.value.trim(); proponi(); } })), cg = campo('Quanti giorni dura di solito', gg, 'Serve solo quando usi la data tipica.');
    const f = h('form', { cls: 'vista', novalidate: true, onsubmit: e => {
      e.preventDefault(); const gia = Object.values(CAT).find(v => C.normale(v.nome) === C.normale(b.nome)); let primo = null;
      if (!(b.giorni >= 1 && b.giorni <= 3650)) { cg.errore('Scrivi un numero di giorni da 1 a 3650.'); primo = cg; }
      if (b.nome.length < 2 || gia) { cn.errore(gia ? 'Esiste già: ' + gia.nome + '. Cambia nome oppure sceglila dall\'elenco.' : 'Scrivi il nome della categoria.'); primo = cn; }
      if (primo) { primo.ingresso.focus(); return; }
      const k = C.aggiungi(b); d.torna(); scegli(k);
    } }, h('div', { cls: 'f-corpo' }, h('h2', {}, 'Nuova categoria'), cn,
      h('div', { cls: 'campo' }, h('span', { cls: 'etichetta' }, 'Icona'), h('div', { cls: 'scegli-icona' }, quadro, bottone('modifica', 'Cambia icona', () => elencoCategorie(d, { titolo: 'Scegli un\'icona', scelta: b.icona, nome: b.nome, soloIcone: true, scegli: k => { b.icona = k; iconaMia = true; disegna(); d.torna(); } })))),
      h('div', { cls: 'campo' }, h('span', { cls: 'etichetta' }, 'Dove si tiene di solito'), dove), cg),
    h('div', { cls: 'f-azioni' }, bottone('annulla', 'Annulla', () => d.torna()), bottone('conferma', 'Crea categoria')));
    proponi(); d.vai('Nuova categoria', f);
  }

  /* ---- Frigo ---- */
  let filtro = 'Tutto', testo = '', daPosare = false;
  const testa = (titolo, stato, ...x) => h('header', { cls: 'testa' }, h('h1', {}, titolo), stato && h('p', {}, stato), x);
  const visibili = () => prodotti.filter(p => (filtro === 'Tutto' || p.posto === filtro) && (p.nome + ' ' + p.marca).toLowerCase().includes(testo.toLowerCase()));
  function frigo() {
    const box = h('div', { cls: 'scaffale' }), stato = h('p', {});
    const riempi = () => {
      const l = visibili(), no = prodotti.filter(p => giorni(p.scadenza) < 0).length;
      stato.textContent = conta(prodotti.length, 'prodotto', 'prodotti') + (no ? ', ' + conta(no, 'scaduto', 'scaduti') : '');
      box.replaceChildren(...(l.length ? ripiani(l, p => h('button', { type: 'button', cls: 'prodotto', onclick: e => dettaglio(p, e.currentTarget) }, inPiedi(p)), { tutti: filtro === 'Tutto' && !testo }).filter(Boolean) : [h('div', { cls: 'dentro' }, h('div', {}, h('h2', {}, 'Nessun prodotto trovato'), h('p', {}, 'Cambia filtro o ricerca.')))]));
    };
    rifai = () => { const prima = posti(box); riempi(); riordina(box, prima); };
    riempi();
    return [h('header', { cls: 'testa' }, h('h1', {}, 'Frigo'), stato, h('div', { cls: 'controlli' },
      h('div', { cls: 'cerca' }, linea('cerca'), h('input', { type: 'search', 'aria-label': 'Cerca un prodotto', placeholder: 'Cerca un prodotto', value: testo, oninput: e => { testo = e.target.value; rifai(); } })),
      scelta('Mostra', ['Tutto', 'Frigo', 'Freezer', 'Dispensa'], filtro, v => { filtro = v; rifai(); }))), box];
  }
  let rifai = () => {};
  function dettaglio(p, da) {
    const d = finestra(p.nome);
    const togli = async (come, quanti) => {
      await d.chiudi(); const prima = prodotti;
      const li = document.querySelector(`[data-id="${p.id}"]`);
      if (quanti >= p.pezzi && li) await muovi(li, [{ transform: 'none', opacity: 1 }, { transform: come === 'buttato' ? 'translateY(50px) rotate(8deg)' : 'translateY(-30px)', opacity: 0 }], 220);
      prodotti = quanti < p.pezzi ? prodotti.map(x => (x.id === p.id ? { ...x, pezzi: x.pezzi - quanti } : x)) : prodotti.filter(x => x.id !== p.id);
      rifai(); avvisa(`${p.nome}: ${quanti > 1 ? quanti + ' ' : ''}${come}`, () => { prodotti = prima; rifai(); });
    };
    let quanti = 1; const g = giorni(p.scadenza);
    d.riempi(vetrina(p), h('div', { cls: 'f-corpo' },
      h('dl', { cls: 'dati' }, h('dt', {}, 'Scadenza'), h('dd', {}, estesa(p.scadenza) + (p.stimata ? ', stimata' : '')), h('dt', {}, 'Quantità'), h('dd', {}, p.pezzi), h('dt', {}, 'Dove'), h('dd', {}, p.posto)),
      g < 0 && h('p', {}, 'Controlla odore e aspetto prima di decidere.'),
      p.pezzi > 1 && passo('Quanti ne togli', 1, 1, p.pezzi, v => { quanti = v; })),
    h('div', { cls: 'f-azioni quattro' }, bottone('elimina', 'Buttato', () => togli('buttato', quanti)), bottone('modifica', 'Modifica', async () => { await d.chiudi(); aggiungi({ modifica: p }); }), bottone('', 'Chiudi', () => d.chiudi()), bottone('conferma', 'Consumato', () => togli('consumato', quanti))));
    d.apri(da && da.querySelector('.icona').getBoundingClientRect());
  }

  /* ---- Aggiungi: fotocamera ---- */
  let sessione = [];
  function barre(codice) {
    let x = 4, r = ''; [2, 1, 3, 1, 1, 2, 1, 4, 2, 1, 1, 3, 2, 2, 1, 1, 4, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 1, 3].forEach((w, i) => { if (i % 2 === 0) r += `<rect x="${x}" width="${w * 2}" height="70"/>`; x += w * 2 + 1; });
    const c = h('span', { cls: 'barre' }); c.innerHTML = `<svg viewBox="0 0 ${x + 3} 70" aria-hidden="true">${r}</svg>${codice}`; return c;
  }
  function fotocamera() {
    let occupata = false;
    const scena = h('section', { cls: 'scena' }), esito = h('p', { role: 'status' }, 'Inquadra il codice a barre');
    const leggi = async caso => {
      if (occupata) return; occupata = true;
      pacco.replaceChildren(barre(CASI[caso].codice)); scena.classList.add('letto'); esito.textContent = 'Codice letto';
      if (navigator.vibrate && navigator.userActivation && navigator.userActivation.isActive) navigator.vibrate(40);
      await aspetta(380); aggiungi({ caso, chiusa: () => { occupata = false; scena.classList.remove('letto'); esito.textContent = 'Inquadra il codice a barre'; } });
    };
    const pacco = h('span', { cls: 'pacco' }, barre(CASI.trovato.codice));
    scena.append(h('header', {}, h('h1', {}, 'Aggiungi'), esito),
      h('button', { type: 'button', cls: 'inquadra', 'aria-label': 'Simula la lettura del codice', onclick: () => leggi('trovato') }, pacco, h('span', { cls: 'cornice', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'))),
      h('div', { cls: 'sotto' }, h('button', { type: 'button', cls: 'bottone torcia', 'aria-pressed': 'false', onclick: e => { const su = scena.classList.toggle('luce'); e.currentTarget.setAttribute('aria-pressed', su); } }, 'Torcia'), bottone('', 'Scrivi a mano', () => aggiungi({}))),
      h('div', { cls: 'solo-bozzetto' }, h('p', { cls: 'piccolo' }, 'Solo nel bozzetto: la fotocamera è finta. Tocca il codice, o prova un caso.'), h('div', {}, [['trovato', 'Trovato'], ['incompleto', 'Dati mancanti'], ['sconosciuto', 'Sconosciuto'], ['fermo', 'Senza rete']].map(([k, t]) => h('button', { type: 'button', onclick: () => leggi(k) }, t)))));
    return [scena];
  }

  /* ---- Aggiungi: avanzamento, scheda, fatto. Una finestra sola ---- */
  function aggiungi({ caso, modifica, chiusa }) {
    let vivo = true;
    const d = finestra(modifica ? 'Modifica prodotto' : 'Aggiungi un prodotto', { chiusa: () => { vivo = false; if (chiusa) chiusa(); } });
    const ripeti = async () => { await d.chiudi(); if (location.hash !== '#aggiungi') location.hash = 'aggiungi'; };

    async function cerca(c) {
      const passi = ['Leggo il codice', 'Cerco nel database', 'Cerco in Open Food Facts', 'Compilo i campi'], barra = h('progress', { max: 4, value: 0, 'aria-label': 'Avanzamento' });
      const voci = passi.map(t => h('li', {}, h('span', { cls: 'tondo' }, linea('spunta')), h('b', {}, t), h('small', { hidden: true })));
      const dice = h('p', { cls: 'voce', role: 'status' }), az = h('div', { cls: 'f-azioni' }, bottone('annulla', 'Annulla', () => d.chiudi()));
      d.riempi(h('div', { cls: 'f-corpo' }, h('h2', { tabindex: '-1' }, 'Cerco il prodotto'), barra, h('ul', { cls: 'passi' }, voci), dice), az); if (!d.open) d.apri();
      const fai = async (i, ms, nota, stato = 'fatto') => {
        voci[i].dataset.stato = 'ora'; dice.textContent = passi[i]; barra.value = i + .4; await aspetta(ms); if (!vivo) return;
        voci[i].dataset.stato = stato; if (stato === 'fermo') voci[i].querySelector('.linea').innerHTML = TRATTI.croce; else barra.value = i + 1;
        if (nota) { const s = voci[i].querySelector('small'); s.textContent = nota; s.hidden = false; dice.textContent = passi[i] + ': ' + nota; }
      };
      await fai(0, 350, c.codice);
      if (c.dove === 'fermo') { await fai(1, 1100, 'Internet non risponde', 'fermo'); if (vivo) { d.querySelector('h2').textContent = 'Ricerca interrotta'; az.replaceChildren(bottone('', 'Scrivi a mano', () => scheda({ codice: c.codice }, 'mano')), bottone('conferma', 'Riprova', () => cerca(CASI.trovato))); } return; }
      await fai(1, 700, c.dove === 'database' ? 'Trovato' : 'Non c\'è ancora');
      if (c.dove === 'database') voci[2].remove(); else await fai(2, 1000, c.dove === 'archivio' ? 'Trovato, ma mancano dei dati' : 'Nessun risultato');
      if (c.dove !== 'nessuno') await fai(3, 400); else barra.value = 4;
      await aspetta(260); if (vivo) scheda(c, 'codice');
    }

    function scheda(dati, origine) {
      const b = { nome: '', marca: '', formato: '', icona: 'altro', posto: 'Frigo', pezzi: 1, scadenza: '', stimata: false, ...dati };
      const v = vetrina(b), mostra = () => v.aggiorna(b);
      const ing = (k, a) => h('input', { type: 'text', value: b[k] || '', autocomplete: 'off', oninput: e => { b[k] = e.target.value.trim(); if (k === 'nome') deduci(); mostra(); }, ...a });
      let categoriaMia = !!b.nome, postoMio = !!b.nome;
      const cat = h('button', { type: 'button', cls: 'apri-categorie', 'aria-haspopup': 'dialog', onclick: () => elencoCategorie(d, { titolo: 'Categoria', scelta: b.icona, nome: b.nome, scegli: k => { d.torna(); categoriaMia = true; prendi(k); mostra(); } }) });
      const prendi = k => { b.icona = k; cat.replaceChildren(icona(k), h('span', {}, CAT[k].nome), linea('giu')); cat.setAttribute('aria-label', 'Categoria: ' + CAT[k].nome); if (!postoMio) { b.posto = /surgelat|congelat[ioae]\b/i.test(b.nome) ? 'Freezer' : CAT[k].posto; dove.imposta(b.posto); } proposta(); };
      const dove = scelta('Dove lo metti', ['Frigo', 'Freezer', 'Dispensa'], b.posto, x => { b.posto = x; postoMio = true; proposta(); });
      const deduci = () => { if (!categoriaMia) prendi(indovina(b.nome)); };

      // Scadenza: si scrive con i soli numeri, oppure si sceglie dal calendario.
      const esito = h('p', { cls: 'esito', role: 'status' }), quadro = h('input', { type: 'date', tabindex: '-1', 'aria-hidden': 'true', onchange: () => { if (quadro.value) metti(quadro.value); } });
      const sc = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'gg/mm/aa', maxlength: 12, value: b.scadenza ? S.scrivi(b.scadenza) : '' });
      const cs = campo('Scadenza', sc); // prima degli ascolti qui sotto: a ogni tasto toglie l'errore vecchio, non quello nuovo
      const racconta = mese => { const n = b.scadenza && giorni(b.scadenza); esito.textContent = !b.scadenza ? '' : (mese ? 'Fine mese: ' : '') + estesa(b.scadenza) + (b.stimata ? ', data stimata' : n < 0 ? '. Già scaduto' : ''); };
      const metti = (x, stimata) => { b.scadenza = x; b.stimata = !!stimata; sc.value = S.scrivi(x); cs.errore(''); racconta(); mostra(); };
      sc.addEventListener('input', e => {
        if (!(e.inputType || '').startsWith('delete')) sc.value = S.componi(sc.value);
        const r = S.leggi(sc.value); b.scadenza = r.data || ''; b.stimata = false; racconta(r.mese); if (r.errore) cs.errore('Questa data non esiste. Ricontrolla i numeri.'); mostra();
      });
      const tipica = h('button', { type: 'button', cls: 'legame', onclick: () => metti(tipicaData(), true) });
      const tipicaData = () => S.aggiungi(OGGI, CAT[b.icona][b.posto === 'Freezer' ? 'freezer' : 'giorni']);
      const proposta = () => { tipica.textContent = 'Non la trovi? Usa la data tipica: ' + corta(tipicaData()); };
      cs.classList.add('scadenza');
      cs.insertBefore(h('div', { cls: 'con-dentro' }, sc, h('button', { type: 'button', cls: 'calendario', 'aria-label': 'Scegli dal calendario', onclick: () => { try { quadro.showPicker(); } catch (e) { quadro.focus(); } } }, linea('calendario')), quadro), cs.children[1]);
      cs.append(esito, tipica); const suo = postoMio; postoMio = true; prendi(b.icona); postoMio = suo; racconta();

      const cn = campo('Nome', ing('nome', { maxlength: 120 })), cm = campo('Marca', ing('marca', { maxlength: 80 })), cf = campo('Formato', ing('formato', { placeholder: 'Per esempio 500 g', maxlength: 40 })), cc = campo('Categoria', cat);
      const mano = origine === 'mano', mancano = origine === 'codice' ? [!b.nome && cn, !b.marca && cm, !b.formato && cf, b.icona === 'altro' && cc].filter(Boolean) : [];
      const resto = [cn, cm, cf, cc].filter(x => !mancano.includes(x) && !(mano && x === cn));
      const base = h('div', { cls: 'fila' }, passo('Quantità', b.pezzi, 1, 99, x => { b.pezzi = x; }), h('div', { cls: 'campo cresce' }, h('span', { cls: 'etichetta' }, 'Dove lo metti'), dove));
      const altri = h('details', {}, h('summary', {}, origine === 'mano' ? 'Marca, formato, categoria' : 'Tutti i dati', linea('giu')), h('div', { cls: 'gruppo', style: 'padding-bottom:8px' }, resto));
      const frase = origine === 'codice' ? (!b.nome ? 'Non conosciamo ancora questo prodotto. Scrivi il nome e la scadenza.' : mancano.length ? 'Prodotto trovato, ma mancano dei dati.' : null) : null;

      const f = h('form', { novalidate: true, onsubmit: e => {
        e.preventDefault(); const r = S.leggi(sc.value); let primo = null;
        if (!b.scadenza) { cs.errore(sc.value ? (r.errore ? 'Questa data non esiste. Ricontrolla i numeri.' : 'Data incompleta. Scrivi giorno, mese e anno.') : 'Scrivi la scadenza che leggi sulla confezione.'); primo = cs; }
        if (!b.nome) { cn.errore('Scrivi il nome del prodotto.'); if (!primo || !b.scadenza && cn.compareDocumentPosition(cs) & 4) primo = cn; }
        if (primo) { const s = primo.closest('details'); if (s) s.open = true; primo.ingresso.focus(); return; }
        salva(b);
      } }, v, h('div', { cls: 'f-corpo' },
        frase && h('p', {}, frase),
        (mano || !b.nome) && cn, cs, mancano.filter(x => x !== cn).length > 0 && h('div', { cls: 'gruppo' }, mancano.filter(x => x !== cn)), base, resto.length > 0 && altri,
        origine === 'codice' && h('button', { type: 'button', cls: 'legame', onclick: ripeti }, 'Non è questo? Ripeti la scansione')),
      h('div', { cls: 'f-azioni' }, bottone('annulla', 'Annulla', () => d.chiudi()), bottone('conferma', 'Salva prodotto')));
      d.riempi(f); if (!d.open) d.apri();
      (mano || !b.nome ? cn.ingresso : sc).focus({ preventScroll: true });
    }

    function salva(b) {
      if (modifica) { prodotti = prodotti.map(x => (x.id === modifica.id ? { ...x, ...b } : x)); d.chiudi().then(() => { rifai(); avvisa(b.nome + ' modificato'); }); return; }
      const p = { ...b, id: 'p' + ++conto }; prodotti = prodotti.concat(p); sessione.push(p); fatto(p);
    }

    function fatto(p) {
      const IN = { Frigo: 'nel frigo', Freezer: 'nel freezer', Dispensa: 'in dispensa' }, x = sessione.slice(-3);
      const t = h('h2', { tabindex: '-1' }, `${p.nome}: ${IN[p.posto]}`);
      const vai = c => async () => { await d.chiudi(); c(); };
      const fila = h('ul', { cls: 'merce', style: 'margin:0;padding-inline:16px' }, x.map(q => h('li', { 'data-id': q.id }, h('div', { cls: 'prodotto' }, h('span', { cls: 'poggia' }, icona(q.icona)), h('span', { cls: 'costa' }, cartellino(q.scadenza))))));
      d.riempi(h('div', { cls: 'ripiano', style: 'padding:24px 0 0' }, fila),
        h('div', { cls: 'f-corpo', role: 'status' }, t, h('p', { cls: 'tenue', style: 'margin-top:4px' }, sessione.length === 1 ? 'Primo prodotto di oggi.' : sessione.length + ' prodotti aggiunti adesso.')),
        h('div', { cls: 'f-azioni tre' }, bottone('', 'Torna al frigo', vai(() => { daPosare = true; filtro = 'Tutto'; testo = ''; if (location.hash === '#frigo') mostra(true); else location.hash = 'frigo'; })), bottone('', 'Scrivi a mano', () => scheda({}, 'mano')), bottone('conferma', 'Scansiona un altro', vai(() => { location.hash = 'aggiungi'; }))));
      posa(fila.lastChild, 2); t.focus({ preventScroll: true });
    }

    if (modifica) scheda(modifica, 'modifica'); else if (caso) cerca(CASI[caso]); else scheda({}, 'mano');
  }

  /* ---- Ricette ---- */
  const RICETTE = [
    { id: 'pollo', nome: 'Pollo al latte con spinaci', minuti: 40, usa: ['pollo', 'spinaci', 'latte'], manca: ['Farina'] },
    { id: 'frittata', nome: 'Frittata di zucchine e ricotta', minuti: 30, usa: ['zucchine', 'uova', 'ricotta'], manca: [] },
    { id: 'risotto', nome: 'Risotto ai piselli', minuti: 30, usa: ['riso', 'pisellisurgelati', 'formaggio'], manca: ['Cipolla'] }];
  const mio = k => prodotti.find(p => p.icona === k && giorni(p.scadenza) >= 0);
  const ricette = () => [testa('Ricette', 'Prima quelle che salvano ciò che scade'), h('div', { cls: 'dentro' }, h('ul', { cls: 'ricette' }, RICETTE.map(r => {
    const x = r.usa.map(mio).filter(Boolean), presto = x.some(p => gruppo(p.scadenza) === 'presto');
    return h('li', {}, h('a', { cls: 'ricetta-voce', href: '#ricetta', onclick: () => { aperta = r.id; } }, h('span', { cls: 'intesta' }, h('h2', {}, r.nome), h('b', { style: 'white-space:nowrap' }, r.minuti + ' min')), h('p', {}, r.manca.length ? 'Ti manca: ' + r.manca.join(', ').toLowerCase() : 'Hai tutto'), h('span', { cls: 'usa' + (presto ? ' presto' : ''), 'aria-label': 'Usa ' + x.map(p => p.nome).join(', ') }, x.map(p => h('span', { cls: 'poggia' }, icona(p.icona), h('span', { cls: 'costa' }, giorni(p.scadenza) <= 14 && cartellino(p.scadenza)))))));
  }))), h('div', { cls: 'azioni' }, bottone('conferma', 'Crea una ricetta', '#crea'))];

  /* Dosi per una persona. Con "manca" l'ingrediente non è in casa. */
  let aperta = 'frittata';
  const DETTAGLI = {
    pollo: { frase: 'Pollo tenero in una salsa chiara, con gli spinaci di domani.', tempi: ['10 min', '30 min', 'Facile'], altro: 'In più: olio, sale e pepe.', serve: 'Padella larga con coperchio, piatto piano, tagliere e coltello.', dura: 'Si conserva in frigo per un giorno, in un contenitore chiuso.',
      ing: [['Petto di pollo', 150, 'g', 'pollo'], ['Spinaci', 150, 'g', 'spinaci'], ['Latte intero', 100, 'ml', 'latte'], ['Farina', 10, 'g', 'farina', true]],
      passi: [['Taglia il pollo a fette spesse 1 cm e passale nella farina.', '5 minuti'], ['Scalda due cucchiai d\'olio e rosola il pollo da entrambi i lati.', '6 minuti, fiamma media. Deve essere dorato.'], ['Versa il latte, copri e abbassa la fiamma.', '12 minuti. Al centro il pollo non deve più essere rosa.'], ['Lava gli spinaci e aggiungili in padella con un pizzico di sale.', '5 minuti'], ['Togli il coperchio e lascia addensare la salsa.', '3 minuti'] ] },
    frittata: { frase: 'Morbida al centro, in padella senza accendere il forno.', tempi: ['8 min', '18 min', 'Facile'], altro: 'In più: olio, sale e pepe.', serve: 'Padella antiaderente da 24 cm con coperchio, ciotola, forchetta, tagliere e coltello.', dura: 'Si conserva in frigo per un giorno, in un contenitore chiuso.',
      ing: [['Zucchine', 1, 'medie', 'zucchine'], ['Uova', 2, '', 'uova'], ['Ricotta', 60, 'g', 'ricotta'], ['Parmigiano Reggiano', 15, 'g', 'formaggio']],
      passi: [['Lava le zucchine, togli le estremità e tagliale a rondelle di 3 mm.', '5 minuti'], ['Scalda un cucchiaio d\'olio e cuoci le zucchine con un pizzico di sale.', '8 minuti, fiamma media. Pronte quando sono dorate ai bordi.'], ['Sbatti le uova con il parmigiano, sale e pepe.', '2 minuti'], ['Versa le uova sulle zucchine e distribuisci la ricotta a cucchiaiate.', '1 minuto'], ['Copri e cuoci finché la superficie non è più liquida.', '7 minuti, fiamma bassa'], ['Gira la frittata con il coperchio e completa la cottura.', '3 minuti. Il centro deve essere sodo.']] },
    risotto: { frase: 'Cremoso, con i piselli dal freezer e il parmigiano alla fine.', tempi: ['5 min', '25 min', 'Media'], altro: 'In più: olio, sale e brodo o acqua calda.', serve: 'Pentola larga, pentolino per il brodo, mestolo, tagliere e coltello.', dura: 'Va mangiato subito. Gli avanzi durano un giorno in frigo.',
      ing: [['Riso Carnaroli', 80, 'g', 'riso'], ['Piselli finissimi', 80, 'g', 'pisellisurgelati'], ['Parmigiano Reggiano', 15, 'g', 'formaggio'], ['Cipolla', 30, 'g', 'cipolle', true]],
      passi: [['Trita la cipolla e falla appassire con un cucchiaio d\'olio.', '5 minuti, fiamma bassa'], ['Aggiungi il riso e tostalo mescolando.', '2 minuti. I chicchi devono essere caldi.'], ['Copri con il brodo caldo e continua ad aggiungerne poco alla volta.', '10 minuti'], ['Unisci i piselli ancora surgelati e finisci la cottura.', '7 minuti. Il riso deve restare al dente.'], ['Spegni, aggiungi il parmigiano e mescola.', '1 minuto']] }
  };
  function ricetta() {
    const r = RICETTE.find(x => x.id === aperta), d = DETTAGLI[aperta], dosi = h('ul', { cls: 'elenco' });
    const inSpesa = t => spesa.some(v => v.nome === t && !v.presa);
    let persone = 2;
    const scrivi = n => { persone = n; dosi.replaceChildren(...d.ing.map(([t, q, u, k, manca]) => h('li', {}, h('div', { cls: 'riga' }, icona(k), h('span', { cls: 'testo' }, t, manca && h('small', {}, inSpesa(t) ? 'È nella spesa' : 'Non ce l\'hai')), h('b', {}, (q * n + ' ' + (q * n === 1 && u === 'medie' ? 'media' : u)).trim()))))); };
    scrivi(2);
    const metti = r.manca.length > 0 && bottone('conferma', 'Metti nella spesa: ' + r.manca[0].toLowerCase(), () => { spesa = spesa.concat({ id: 's' + ++conto + 'n', nome: r.manca[0], icona: d.ing.find(x => x[4])[3], presa: false }); metti.remove(); scrivi(persone); avvisa(r.manca[0] + ' è nella spesa'); }, { style: 'margin-top:14px' });
    if (metti && inSpesa(r.manca[0])) metti.hidden = true;
    return [h('header', { cls: 'testa' }, h('a', { cls: 'legame indietro', href: '#ricette' }, 'Torna alle ricette'), h('h1', {}, r.nome), h('p', {}, d.frase), h('dl', { cls: 'tempi' }, ['Preparazione', 'Cottura', 'Difficoltà'].map((x, i) => h('div', {}, h('dt', {}, x), h('dd', {}, d.tempi[i]))))),
      h('div', { cls: 'dentro due-colonne' }, h('div', {}, h('div', { cls: 'titolo-riga' }, h('h2', {}, 'Ingredienti')), dosi, metti, h('div', { style: 'margin-top:14px' }, passo('Persone', 2, 1, 8, scrivi)), h('p', { cls: 'tenue piccolo', style: 'margin-top:10px' }, d.altro), h('h2', { style: 'margin:28px 0 8px' }, 'Cosa ti serve'), h('p', {}, d.serve)),
        h('div', {}, h('h2', { style: 'margin-bottom:18px' }, 'Procedimento'), h('ol', { cls: 'cottura' }, d.passi.map(p => h('li', {}, h('p', {}, p[0]), h('small', {}, p[1])))), h('p', { style: 'margin-top:24px' }, d.dura)))];
  }
  function crea() {
    const scelti = new Set(), vai = bottone('conferma', '', () => { aperta = 'frittata'; location.hash = 'ricetta'; });
    const dice = () => { vai.textContent = scelti.size ? 'Crea con ' + conta(scelti.size, 'prodotto', 'prodotti') : 'Scegli un prodotto'; vai.disabled = !scelti.size; }; dice();
    const voce = p => { const no = giorni(p.scadenza) < 0; return h('button', { type: 'button', cls: 'prodotto', disabled: no, 'aria-pressed': no ? null : 'false', onclick: e => { const su = !scelti.has(p.id); su ? scelti.add(p.id) : scelti.delete(p.id); e.currentTarget.setAttribute('aria-pressed', su); dice(); } }, inPiedi(p, !no && h('span', { cls: 'spunta', 'aria-hidden': 'true' }, linea('spunta')))); };
    const ordine = ripiani(prodotti, voce, { nota: { scaduti: 'Non si possono usare' } }).filter(Boolean), sc = ordine.find(x => x.classList.contains('scaduti'));
    return [testa('Crea una ricetta', 'Tocca i prodotti che vuoi usare'), h('div', { cls: 'scegli' }, ordine.filter(x => x !== sc), sc), h('div', { cls: 'dentro' }, h('div', { cls: 'fila' }, passo('Persone', 2, 1, 8, () => {}), h('div', { cls: 'campo cresce' }, h('span', { cls: 'etichetta' }, 'Tempo massimo, in minuti'), scelta('Tempo massimo', ['20', '30', '45', '60'], '30', () => {}))), h('p', { cls: 'tenue' }, 'Ti restano 2 ricette oggi.')), h('div', { cls: 'azioni' }, bottone('annulla', 'Annulla', '#ricette'), vai)];
  }

  /* ---- Spesa ---- */
  function paginaSpesa() {
    const box = h('div', { cls: 'dentro spesa' }), stato = h('p', {}), testoNuovo = h('input', { type: 'text', 'aria-label': 'Aggiungi alla spesa', placeholder: 'Aggiungi alla spesa', maxlength: 80, autocomplete: 'off', enterkeyhint: 'done' });
    const voce = v => h('li', { 'data-id': v.id }, h('label', { cls: 'riga' }, h('input', { type: 'checkbox', checked: v.presa, onchange: async e => { v.presa = e.target.checked; await aspetta(calmo() ? 0 : 340); aggiorna(); const c = box.querySelector(`[data-id="${v.id}"] input`); if (c) c.focus({ preventScroll: true }); } }), h('span', { cls: 'quadro' }, linea('spunta')), icona(v.icona), h('span', { cls: 'testo' }, h('span', { cls: 'barrata' }, v.nome))));
    const riempi = () => {
      const da = spesa.filter(v => !v.presa), prese = spesa.filter(v => v.presa); stato.textContent = da.length ? conta(da.length, 'cosa da prendere', 'cose da prendere') : 'Hai preso tutto';
      box.replaceChildren(...[da.length ? h('ul', { cls: 'elenco' }, da.map(voce)) : h('div', {}, h('h2', {}, spesa.length ? 'Hai preso tutto' : 'La lista è vuota'), h('p', {}, 'Scrivi qui sopra la prossima cosa da comprare.')),
        prese.length > 0 && h('section', {}, h('div', { cls: 'titolo-riga' }, h('h2', {}, 'Prese'), h('button', { type: 'button', cls: 'legame', onclick: () => { const prima = spesa; spesa = da; aggiorna(); avvisa(conta(prese.length, 'voce tolta', 'voci tolte'), () => { spesa = prima; aggiorna(); }); } }, 'Togli le prese')), h('ul', { cls: 'elenco' }, prese.map(voce)))].filter(Boolean));
    };
    const aggiorna = () => { const prima = posti(box); riempi(); riordina(box, prima); }; riempi();
    return [h('header', { cls: 'testa' }, h('h1', {}, 'Spesa'), stato, h('div', { cls: 'controlli' }, h('form', { cls: 'nuova', onsubmit: e => { e.preventDefault(); const n = testoNuovo.value.trim(); testoNuovo.value = ''; testoNuovo.focus(); if (!n) return; const gia = spesa.find(v => v.nome.toLowerCase() === n.toLowerCase() && !v.presa); if (gia) { avvisa(gia.nome + ' è già in lista'); return; } spesa = [{ id: 's' + ++conto + 'n', nome: n[0].toUpperCase() + n.slice(1), icona: indovina(n), presa: false }].concat(spesa); aggiorna(); } }, testoNuovo, bottone('conferma', 'Aggiungi')))), box];
  }

  /* ---- Profilo ---- */
  const SPRECHI = [['lug', 'Luglio', 6, 24], ['ago', 'Agosto', 3, 15], ['set', 'Settembre', 5, 28], ['ott', 'Ottobre', 4, 30], ['nov', 'Novembre', 3, 27], ['dic', 'Dicembre', 2, 31]];
  function profilo() {
    const dice = h('p', { role: 'status' }), max = Math.max(...SPRECHI.map(x => x[2]));
    const colonne = SPRECHI.map(([, mese, b, c], i) => h('button', { type: 'button', 'aria-label': `${mese}: ${b} buttati, ${c} consumati`, onclick: () => scegli(i), onpointerenter: () => scegli(i) }, h('span', {}, b), h('i', { style: `height:${Math.round(b / max * 124)}px` })));
    const scegli = i => { colonne.forEach((x, n) => x.setAttribute('aria-pressed', n === i)); const [, mese, b, c] = SPRECHI[i]; dice.textContent = `${mese}: ${conta(b, 'prodotto buttato', 'prodotti buttati')} e ${c} consumati.`; }; scegli(5);
    const riga = (t, s, vai) => h('li', {}, h('button', { type: 'button', cls: 'riga', onclick: vai || (() => avvisa('Nel bozzetto questa voce non si apre')) }, h('span', { cls: 'testo' }, h('strong', {}, t), s && h('small', {}, s)), linea('avanti')));
    const persona = (n, r) => h('li', {}, h('div', { cls: 'riga' }, h('span', { cls: 'persona', 'aria-hidden': 'true' }, n[0]), h('span', { cls: 'testo' }, h('strong', {}, n), h('small', {}, r))));
    return [testa('Profilo', 'anna@esempio.it'), h('div', { cls: 'dentro' },
      h('section', {}, h('div', { cls: 'titolo-riga' }, h('h2', {}, 'Frigo di casa'), bottone('conferma', 'Invita una persona', () => avvisa('Nel bozzetto l\'invito non si apre'))), h('ul', { cls: 'elenco' }, persona('Anna', 'Proprietaria, sei tu'), persona('Marco', 'Aggiunge e toglie prodotti'))),
      h('section', {}, h('div', { cls: 'titolo-riga' }, h('h2', {}, 'Prodotti buttati')), h('div', { cls: 'grafico' }, dice, h('div', { cls: 'colonne' }, colonne), h('div', { cls: 'mesi', 'aria-hidden': 'true' }, SPRECHI.map(x => h('span', {}, x[0]))))),
      h('section', {}, h('div', { cls: 'titolo-riga' }, h('h2', {}, 'Account')), h('ul', { cls: 'elenco' }, riga('Cambia password'), riga('Scarica i miei dati', 'Prodotti, spesa e sprechi in un file'), riga('Fonti e licenze'), riga('Elimina account')))),
      h('div', { cls: 'azioni' }, bottone('sinistra', 'Esci', () => chiudiPorta()))];
  }

  /* ---- Porta: accesso ---- */
  let porta = null, dentro = false;
  function creaPorta() {
    const foglio = h('div', { cls: 'appeso' });
    const disegna = quale => {
      const cal = [h('span', { cls: 'calamita', 'aria-hidden': 'true' }), h('span', { cls: 'calamita', 'aria-hidden': 'true' })];
      if (quale === 'posta') { foglio.replaceChildren(...cal, h('h1', { tabindex: '-1' }, 'Guarda la posta'), h('p', {}, 'Ti abbiamo mandato un messaggio. Apri il collegamento che contiene per continuare.'), bottone('conferma', 'Torna ad Accedi', () => disegna('Accedi'))); foglio.querySelector('h1').focus(); return; }
      const nuovo = quale === 'Crea account', recupera = quale === 'recupera';
      const email = campo('Email', h('input', { type: 'email', autocomplete: nuovo ? 'email' : 'username', value: 'anna@esempio.it' }));
      const pw = h('input', { type: 'password', autocomplete: nuovo ? 'new-password' : 'current-password', value: nuovo || recupera ? '' : 'solo-un-esempio' }), cp = campo('Password', pw, nuovo && 'Almeno 10 caratteri.');
      const occhio = h('button', { type: 'button', cls: 'legame', 'aria-pressed': 'false', onclick: () => { const v = pw.type === 'password'; pw.type = v ? 'text' : 'password'; occhio.textContent = v ? 'Nascondi' : 'Mostra'; occhio.setAttribute('aria-pressed', v); } }, 'Mostra');
      cp.insertBefore(h('div', { cls: 'con-dentro' }, pw, occhio), cp.children[1]);
      const invia = bottone('conferma', recupera ? 'Manda il collegamento' : quale);
      const f = h('form', { novalidate: true, style: 'display:grid;gap:18px', onsubmit: async e => {
        e.preventDefault(); let ko = null;
        if (!recupera && (nuovo ? pw.value.length < 10 : !pw.value)) { cp.errore(nuovo ? 'Usa almeno 10 caratteri.' : 'Scrivi la password.'); ko = pw; }
        if (!/^\S+@\S+\.\S+$/.test(email.ingresso.value)) { email.errore('Scrivi un indirizzo email completo, per esempio nome@esempio.it.'); ko = email.ingresso; }
        if (ko) { ko.focus(); return; }
        invia.disabled = true; invia.textContent = 'Un momento…'; await aspetta(500); if (nuovo || recupera) disegna('posta'); else apriPorta();
      } }, h('h1', {}, recupera ? 'Password dimenticata' : nuovo ? 'Crea il tuo frigo' : 'Apri il tuo frigo'), !recupera && scelta('Hai già un account?', ['Accedi', 'Crea account'], quale, v => { disegna(v); foglio.querySelector(':checked').focus(); }), email, !recupera && cp, invia);
      foglio.replaceChildren(...[...cal, f, recupera ? h('button', { type: 'button', cls: 'legame', onclick: () => disegna('Accedi') }, 'Torna ad Accedi') : !nuovo && h('button', { type: 'button', cls: 'legame', onclick: () => disegna('recupera') }, 'Password dimenticata')].filter(Boolean));
    };
    disegna('Accedi');
    return h('div', { cls: 'porta' }, h('div', { cls: 'pannello' }, h('div', { cls: 'congelatore' }, h('strong', {}, 'Il mio frigo'), h('span', { cls: 'maniglia', 'aria-hidden': 'true' })), h('div', { cls: 'sportello' }, foglio, h('div', { cls: 'attaccati', 'aria-hidden': 'true' }, ['pomodori', 'latte', 'banane', 'formaggio', 'uova', 'carote'].map(icona)), h('span', { cls: 'maniglia', 'aria-hidden': 'true' }))));
  }
  const APERTA = 'perspective(1800px) rotateY(-100deg)', CHIUSA = 'perspective(1800px) rotateY(0deg)';
  async function apriPorta() {
    dentro = true; app.inert = false; location.hash === '#frigo' ? mostra() : (location.hash = 'frigo');
    const p = porta; porta = null; p.inert = true;
    await muovi(p, [{ transform: CHIUSA, opacity: 1 }, { transform: APERTA, opacity: 1 }], 700, { easing: 'cubic-bezier(.5,0,.2,1)' }); p.remove(); main.focus({ preventScroll: true });
  }
  async function chiudiPorta() {
    dentro = false; app.inert = true; porta = creaPorta(); document.body.append(porta);
    await muovi(porta, [{ transform: APERTA, opacity: 1 }, { transform: CHIUSA, opacity: 1 }], 520, { easing: 'cubic-bezier(.3,0,.3,1)' }); history.replaceState(null, '', '#frigo'); mostra();
  }

  /* ---- Messaggio ---- */
  let orologio; const messaggio = h('div', { cls: 'messaggio', role: 'status', hidden: true });
  function avvisa(t, ripristina) {
    clearTimeout(orologio); messaggio.replaceChildren(h('span', {}, t)); if (ripristina) messaggio.append(bottone('modifica', 'Ripristina', () => { messaggio.hidden = true; ripristina(); }));
    messaggio.hidden = false; muovi(messaggio, [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); orologio = setTimeout(() => { messaggio.hidden = true; }, ripristina ? 8000 : 3500);
  }

  /* ---- Percorsi ---- */
  const VOCI = [['frigo', 'Frigo'], ['ricette', 'Ricette'], ['aggiungi', 'Aggiungi'], ['spesa', 'Spesa'], ['profilo', 'Profilo']];
  const PAGINE = { frigo, ricette, crea, ricetta, aggiungi: fotocamera, spesa: paginaSpesa, profilo }, MADRE = { crea: 'ricette', ricetta: 'ricette' };
  const main = h('main', { tabindex: '-1' }), segno = h('li', { cls: 'segno', 'aria-hidden': 'true' });
  const legami = VOCI.map(([k, t]) => h('a', { href: '#' + k }, k === 'aggiungi' ? h('span', {}, linea(k)) : linea(k), t));
  const app = h('div', { cls: 'app' }, h('nav', { cls: 'menu', 'aria-label': 'Sezioni' }, h('ul', {}, segno, legami.map((a, i) => h('li', { cls: i === 2 && 'piu' }, a)))), main);
  let ultima = -1;
  function mostra(cambiata) {
    const q = location.hash.slice(1), v = PAGINE[q] ? q : 'frigo', i = VOCI.findIndex(x => x[0] === (MADRE[v] || v));
    legami.forEach((a, n) => (n === i ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    segno.style.transform = largo() ? `translateY(${legami[i].parentElement.offsetTop}px)` : `translateX(${i * 100}%)`; segno.style.opacity = i === 2 && !largo() ? 0 : 1;
    if (v !== 'aggiungi' && v !== 'frigo') sessione = [];
    main.replaceChildren(...PAGINE[v]().filter(Boolean)); document.title = main.querySelector('h1').textContent + ' | Il mio frigo';
    if (cambiata) {
      scrollTo(0, 0); main.focus({ preventScroll: true });
      const lato = i === ultima ? 0 : i > ultima ? 1 : -1; [...main.children].filter(e => !e.matches('.testa, .azioni')).forEach(e => muovi(e, [{ transform: `translateX(${lato * 24}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 240));
    }
    if (daPosare && v === 'frigo') { daPosare = false; sessione.forEach((p, n) => { const e = main.querySelector(`[data-id="${p.id}"]`); if (e) { if (!n) e.scrollIntoView({ block: 'center' }); posa(e, n + 2); } }); sessione = []; }
    ultima = i;
  }
  porta = creaPorta(); document.body.append(app, messaggio);
  if (/^#(ricette|crea|ricetta|aggiungi|spesa|profilo)$/.test(location.hash)) dentro = true; else { app.inert = true; document.body.append(porta); }
  addEventListener('hashchange', () => { if (!dentro) return; mostra(true); });
  matchMedia('(min-width: 768px)').addEventListener('change', () => mostra());
  mostra();
})();
