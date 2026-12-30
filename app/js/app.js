(function () {
  'use strict';
  const C = window.Core, Foto = window.Foto, FOODS = window.Data.FOODS, RECIPES = window.Data.RECIPES, QUICK = window.Data.QUICK;
  const PLACES = { frigo: 'Frigo', freezer: 'Freezer', dispensa: 'Dispensa' };
  // Tipo di cibo; uno sconosciuto (scritto da una versione più nuova) vale come "Altro".
  const kindOf = k => FOODS[k] || FOODS.altro;
  const $ = id => document.getElementById(id);
  const native = window.Android || null;

  // ---- Dati, salvati su questo dispositivo ----
  const KEY = 'frigo-v1';
  const EMPTY = () => ({ items: [], shop: [], log: [], seen: {}, catalog: {}, snooze: 0, sync: null, photos: {} });
  let db = EMPTY();
  const stored = (native && native.load && native.load()) || localStorage.getItem(KEY) || '{}';
  try { db = Object.assign(EMPTY(), JSON.parse(stored)); }
  catch (e) { localStorage.setItem(KEY + '-danneggiato', stored); }
  let link = null;
  function save() { store(); if (link) link.changed(); }
  function store() {
    const text = JSON.stringify(db);
    let ok = true;
    if (native && native.save) ok = native.save(text);
    else try { localStorage.setItem(KEY, text); } catch (e) { ok = false; }
    if (!ok) toast('Memoria piena: l\'ultima modifica non è stata salvata.');
    if (native && native.setAlerts) native.setAlerts(JSON.stringify(db.items.map(i => ({ id: i.id, name: C.fullName(i), exp: i.exp }))));
  }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---- Costruzione elementi: i testi passano sempre da textContent ----
  function h(tag, props) {
    const el = document.createElement(tag); props = props || {};
    Object.keys(props).forEach(k => {
      const v = props[k];
      if (v === undefined || v === null || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v);
    });
    const add = c => {
      if (Array.isArray(c)) c.forEach(add);
      else if (c !== null && c !== undefined && c !== false) el.appendChild(c.nodeType ? c : document.createTextNode(c));
    };
    for (let i = 2; i < arguments.length; i++) add(arguments[i]);
    return el;
  }
  const btn = (label, fn, cls) => h('button', { type: 'button', cls: 'btn ' + (cls || ''), onclick: fn }, label);
  function icon(name) { const s = h('span', { cls: 'fig' }); s.innerHTML = window.Icons(name); return s; }

  // ---- Rete: get(indirizzo) -> { status, text }; la promessa fallisce se internet non risponde ----
  const asked = {};
  window.onLookup = (u, status, text) => { (asked[u] || []).splice(0).forEach(f => f(status, text)); };
  function get(url) {
    return new Promise((ok, no) => {
      // Limite di riserva: le WebView vecchie a volte non segnalano l'errore.
      const timer = setTimeout(() => no(new Error('tempo scaduto')), 15000);
      const answer = (status, text) => { clearTimeout(timer); if (status) ok({ status: status, text: text }); else no(new Error('rete')); };
      if (native && native.lookup) { (asked[url] = asked[url] || []).push(answer); native.lookup(url); return; }
      const x = new XMLHttpRequest();
      x.open('GET', url); x.onload = () => answer(x.status, x.responseText); x.onerror = () => answer(0); x.send();
    });
  }

  // ---- Foto dei prodotti ----
  // Quelle trovate da sole restano in db.photos, su questo dispositivo: non passano dalla sincronizzazione.
  const finder = Foto.finder({ get: get, data: window.Data, cache: () => db.photos, saved: store, now: Date.now, gap: 8000, burst: 3 });
  const drawn = {}; // foto già arrivate: al ridisegno compaiono subito, senza lampeggiare
  function pic(it, done) {
    const s = icon(it.food);
    const show = u => {
      if (!u) return;
      const im = h('img', { alt: '' }), put = () => { s.textContent = ''; s.className = 'fig foto'; s.appendChild(im); };
      // Le foto passano dalla memoria del service worker solo se chieste con CORS; nell'app Android arrivano dal ponte.
      if (!native) im.crossOrigin = 'anonymous';
      im.onload = () => { drawn[u] = 1; if (!im.parentNode) put(); };
      im.src = u; if (drawn[u]) put();
    };
    if (!it.nofoto) show(Foto.safe(it.img) || finder.want(it, (u, off) => { show(u); if (done) done(u, off); }, !!done));
    return s;
  }
  const brand = it => it.brand && h('span', { cls: 'marca' }, it.brand);
  // Tovaglia con il piatto: gli ingredienti principali della ricetta.
  const cloth = r => h('span', { cls: 'tovaglia t' + RECIPES.indexOf(r) % 4 }, h('span', { cls: 'piatto' }, r.k.map(k => icon(k))));
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  function longDate(s) { const p = s.split('-'); return +p[2] + ' ' + MESI[p[1] - 1] + (p[0] !== C.todayStr().slice(0, 4) ? ' ' + p[0] : ''); }
  function when(exp) {
    const n = C.daysBetween(C.todayStr(), exp);
    if (n < -1) return 'scaduto da ' + -n + ' giorni';
    if (n === -1) return 'scaduto ieri';
    if (n === 0) return 'scade oggi';
    if (n === 1) return 'scade domani';
    if (n <= 30) return 'tra ' + n + ' giorni';
    const p = exp.split('-'); return +p[2] + '/' + +p[1] + '/' + p[0].slice(2);
  }
  const tag = it => h('span', { cls: 'data l' + C.level(it.exp, C.todayStr()) }, when(it.exp));

  // ---- Finestre e messaggi ----
  let toastTimer;
  function toast(msg, undo) {
    const t = $('toast'); t.textContent = '';
    t.appendChild(h('span', { style: 'padding:10px 10px 10px 0' }, msg));
    if (undo) t.appendChild(h('button', { type: 'button', onclick: () => { t.className = ''; undo(); } }, 'Annulla'));
    t.className = 'su'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 6000);
  }
  let sheetName = '', backTo = null, opener = null;
  function sheet(name, cls) {
    const el = h('section', { cls: 'foglio ' + (cls || ''), role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
    if (!sheetName) opener = document.activeElement;
    for (let i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function add(c) { if (Array.isArray(c)) c.forEach(add); else if (c) el.appendChild(c); });
    const l = $('layer'); l.textContent = ''; l.appendChild(el); l.scrollTop = 0; sheetName = name; backTo = null;
    const t = el.querySelector('h1, h2'); if (t) el.setAttribute('aria-label', t.textContent);
    el.focus();
    return el;
  }
  function close() { $('layer').textContent = ''; sheetName = ''; backTo = null; onDate = null; lookupId++; render(); const o = opener; opener = null; (o && document.body.contains(o) && o !== document.body ? o : $('main')).focus(); }
  $('layer').addEventListener('click', e => { if (e.target.id === 'layer' && ['item', 'recipe', 'add', 'link'].indexOf(sheetName) >= 0) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetName && sheetName !== 'alert') close(); });
  // Con una finestra aperta il tasto Tab gira al suo interno.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !sheetName) return;
    const all = [].filter.call($('layer').querySelectorAll('button, input, select, a[href]'), x => !x.disabled && x.offsetParent);
    const at = document.activeElement, first = all[0], end = all[all.length - 1]; if (!first) return;
    if (!$('layer').contains(at) || (e.shiftKey ? at === first || all.indexOf(at) < 0 : at === end)) { e.preventDefault(); (e.shiftKey ? end : first).focus(); }
  });
  // Tasto indietro di Android: true se c'era qualcosa da chiudere.
  window.onBack = () => { if (backTo) { backTo(); return true; } if (sheetName === 'alert') { snooze(); return true; } if (sheetName) { close(); return true; } if (view !== 'frigo') { go('frigo'); return true; } return false; };

  // ---- Scansione ----
  function startScan() {
    if (native && native.scanBarcode) native.scanBarcode();
    else if (window.Camera.ok) camera(false, 'Inquadra il codice a barre', window.onBarcode);
    else addSheet(true);
  }
  function camera(qr, title, found) {
    const video = h('video', { playsinline: true, muted: true, autoplay: true }), err = h('p', { cls: 'errore', role: 'alert' }); video.muted = true;
    sheet('scan', 'camera', h('h1', {}, title), video, err, h('div', { cls: 'fila azioni' }, !qr && btn('Scrivi il numero', () => addSheet(true)), btn('Annulla', close)));
    window.Camera.read(video, qr, found, msg => { err.textContent = msg; });
  }
  function addSheet(manual) {
    const input = h('input', { type: 'text', inputmode: manual ? 'numeric' : null, maxlength: 80, placeholder: manual ? 'Numero sotto le barre' : 'Nome o codice', 'aria-label': manual ? 'Codice a barre' : 'Nome del prodotto o codice a barre' });
    const err = h('p', { cls: 'errore' });
    const submit = e => {
      e.preventDefault(); const text = input.value.trim(), code = text.replace(/\s/g, '');
      if (!code) { err.textContent = 'Scrivi il nome o il numero del codice.'; input.focus(); return; }
      if (/[^\d]/.test(code)) { const food = C.guessFood(text, [], FOODS); form({ food: food, name: text, place: C.guessPlace(text, [], food, FOODS) }); return; }
      if (C.validEan(code)) window.onBarcode(code); else err.textContent = 'Il codice non torna: ricontrolla le cifre, devono essere 8, 12 o 13.';
    };
    sheet('add', '', h('h1', {}, 'Aggiungi un prodotto'),
      manual || h('p', { style: 'margin-top:14px' }, btn('Scansiona il codice a barre', startScan, 'pieno')),
      h('form', { cls: 'aggiungi', style: 'margin-top:16px', onsubmit: submit }, input, h('button', { cls: 'btn pieno' }, 'Cerca')), err,
      h('h2', { style: 'margin-top:20px' }, 'Freschi e sfusi'),
      h('div', { cls: 'icone' }, QUICK.map(k => h('button', { type: 'button', onclick: () => form({ food: k, name: k === 'altro' || k === 'avanzi' ? '' : FOODS[k].n }) }, icon(k), FOODS[k].n))),
      h('div', { cls: 'azioni' }, btn('Chiudi', close)));
  }

  let lookupId = 0;
  window.onBarcode = function (code) {
    code = String(code);
    if (!C.validEan(code)) { addSheet(); toast('Codice non riconosciuto. Riprova o scrivi il numero.'); return; }
    const known = db.catalog[code];
    if (known) { const k = C.fromCatalog(known); form(Object.assign({ code: code, place: C.guessPlace(k.name, [], k.food, FOODS) }, k)); return; }
    if (C.isStoreCode(code)) { form({ food: 'altro', name: '' }, 'È un\'etichetta del banco del negozio: scrivi tu che prodotto è.'); return; }
    sheet('lookup', '', h('h1', {}, 'Cerco il prodotto…'), h('p', {}, code), h('div', { cls: 'azioni' }, btn('Scrivilo a mano', () => { lookupId++; form({ code: code, food: 'altro', name: '' }); })));
    const mine = ++lookupId;
    const done = (p, note) => { if (mine === lookupId) { lookupId++; form(p, note); } };
    const fail = note => done({ code: code, food: 'altro', name: '' }, note);
    const url = 'https://world.openfoodfacts.org/api/v2/product/' + code + '.json?product_type=all&fields=product_type,product_name,product_name_it,brands,quantity,image_front_small_url,categories_tags';
    const offline = () => fail('Internet non risponde. Scrivi il nome: la prossima volta lo ricorderò.');
    const answer = (status, text) => {
      let p = null; try { p = JSON.parse(text).product; } catch (e) { /* risposta non valida */ }
      const name = p && (p.product_name_it || p.product_name);
      if (status !== 404 && status >= 400) return fail('L\'archivio online ora non risponde. Scrivi il nome: la prossima volta lo ricorderò.');
      if (!name) return done({ code: code, food: 'altro', name: '', brand: ((p && p.brands) || '').split(',')[0].trim() }, 'Questo prodotto non è nell\'archivio online. Scrivi il nome: la prossima volta lo ricorderò.');
      const other = { beauty: 'igiene', petfood: 'animali', product: 'casa' }[p.product_type];
      let food = C.guessFood(name, p.categories_tags, FOODS); if (food === 'altro' && other) food = other;
      done({ code: code, name: name, brand: (p.brands || '').split(',')[0].trim(), food: food, place: C.guessPlace(name, p.categories_tags, food, FOODS), img: Foto.safe(p.image_front_small_url) });
    };
    get(url).then(r => answer(r.status, r.text), offline);
  };

  // ---- Inserimento e modifica ----
  let onDate = null;
  window.onDateText = text => { if (onDate) onDate(text); };
  function form(p, note) {
    const today = C.todayStr(), editing = !!p.id;
    let food = p.food || 'altro', place = p.place || kindOf(food).p || 'frigo', est = editing ? p.est : true;
    let img = Foto.safe(p.img), nofoto = !!p.nofoto, chosen = food !== 'altro';
    const name = h('input', { type: 'text', value: p.name || '', maxlength: 80, placeholder: 'Per esempio: lasagne di ieri' });
    const maker = h('input', { type: 'text', value: p.brand || '', maxlength: 60, placeholder: 'Per esempio: Granarolo' });
    const exp = h('input', { type: 'date', value: p.exp || C.suggestExpiry(food, place, today, FOODS) });
    const qty = h('input', { type: 'number', min: 1, max: 99, value: p.qty || 1 });
    const hint = h('p', { cls: 'nota', style: 'margin-top:6px' }), err = h('p', { cls: 'errore', role: 'alert' });
    const kind = h('select', {}, Object.keys(FOODS).map(k => h('option', { value: k }, FOODS[k].n))); kind.value = FOODS[food] ? food : 'altro';
    const places = h('div', { cls: 'fila scelta' });
    const setHint = () => { hint.textContent = est ? 'Data tipica per questo cibo, non quella vera: controlla sulla confezione.' : exp.value ? when(exp.value) : ''; };
    const suggest = () => { if (est) exp.value = C.suggestExpiry(food, place, today, FOODS); setHint(); };
    const setExp = v => { exp.value = v; est = false; err.textContent = ''; setHint(); };
    const drawPlaces = () => {
      places.textContent = '';
      Object.keys(PLACES).forEach(k => places.appendChild(h('button', {
        type: 'button', 'aria-pressed': String(k === place), onclick: () => {
          // Congelare o scongelare cambia la durata: la vecchia data non vale più.
          if (editing && (k === 'freezer') !== (place === 'freezer')) est = true;
          place = k; drawPlaces(); suggest();
        }
      }, PLACES[k])));
    };
    const setKind = () => { if (!editing) place = C.guessPlace(name.value, [], food, FOODS); drawPlaces(); suggest(); drawPhoto(); };
    kind.onchange = () => { food = kind.value; chosen = true; setKind(); };
    // Foto: si cerca da sola quando il nome è scritto; con "Cambia foto" si sceglie tra quelle trovate.
    const cur = () => ({ name: name.value.trim(), brand: maker.value.trim(), food: food, img: img, nofoto: nofoto });
    const frame = h('div', { cls: 'cornice' }), found = h('div', { cls: 'foto-scelte' }), said = h('p', { cls: 'nota', role: 'status' });
    let turn = 0;
    function drawPhoto() {
      const mine = ++turn, it = cur(); frame.textContent = ''; said.textContent = '';
      let waiting = !it.nofoto && !it.img && !!it.name;
      frame.appendChild(pic(it, (u, off) => { waiting = false; if (mine === turn) said.textContent = u ? '' : off ? 'Internet non risponde: per ora resta il disegno.' : 'Nessuna foto trovata: resta il disegno.'; }));
      const known = waiting ? finder.known(it) : null;
      if (waiting) said.textContent = known === null ? 'Cerco la foto…' : known ? '' : 'Nessuna foto trovata: resta il disegno.';
    }
    const pickPhoto = u => { img = u; nofoto = !u; found.textContent = ''; drawPhoto(); };
    const change = btn('Cambia foto', () => {
      const it = cur(); if (!it.name) { said.textContent = 'Scrivi prima il nome del prodotto.'; name.focus(); return; }
      const mine = ++turn; change.disabled = true; found.textContent = ''; said.textContent = 'Cerco le foto…';
      Foto.choices(get, it, window.Data).then(list => {
        if (mine !== turn) return;
        said.textContent = list.length ? 'Tocca quella giusta.' : 'Non ho trovato foto. Prova a correggere nome o marca.';
        list.forEach((u, n) => {
          const im = h('img', { alt: 'Foto ' + (n + 1) }), b = h('button', { type: 'button', cls: 'attesa', onclick: () => pickPhoto(u) }, im);
          if (!native) im.crossOrigin = 'anonymous';
          im.onload = () => { b.className = ''; };
          im.onerror = () => { if (b.parentNode) b.parentNode.removeChild(b); }; im.src = u; found.appendChild(b);
        });
        found.appendChild(h('button', { type: 'button', onclick: () => pickPhoto('') }, icon(food), 'Solo disegno'));
      }, () => { if (mine === turn) said.textContent = 'Internet non risponde. Riprova tra poco.'; }).then(() => { change.disabled = false; });
    });
    name.onchange = maker.onchange = () => {
      // Il tipo segue il nome finché non lo si sceglie a mano.
      if (!editing && !chosen && name.value.trim()) { food = C.guessFood(name.value, [], FOODS); kind.value = food; setKind(); } else drawPhoto();
    };
    exp.oninput = exp.onchange = () => { est = false; setHint(); };
    onDate = text => { const d = C.parsePrintedDate(text, today); if (d) setExp(d); else err.textContent = 'Non ho trovato una data nella foto. Riprova più da vicino o scrivila.'; };
    drawPlaces(); setHint(); drawPhoto();
    const submit = e => {
      e.preventDefault();
      const n = name.value.trim(), q = Math.max(1, Math.min(99, parseInt(qty.value, 10) || 1));
      if (!n) { err.textContent = 'Scrivi il nome del prodotto.'; name.focus(); return; }
      if (!/^\d{4}-\d\d-\d\d$/.test(exp.value)) { err.textContent = 'Scegli una data di scadenza.'; return; }
      const it = { id: p.id || newId(), code: p.code || '', name: n, brand: maker.value.trim(), img: nofoto ? '' : img, food: food, place: place, qty: q, exp: exp.value, est: est, added: p.added || today };
      if (nofoto) it.nofoto = true;
      db.items = db.items.filter(x => x.id !== it.id).concat(it);
      if (it.code) db.catalog[it.code] = C.toCatalog(it, FOODS);
      // Dopo una modifica si resta sul ripiano che si stava guardando, se il prodotto è ancora lì.
      if (!editing || filter !== place) filter = 'tutto';
      save(); view = 'frigo'; close();
      toast(editing ? 'Modifiche salvate.' : C.fullName(it) + ' aggiunto.'); checkAlerts();
    };
    sheet('form', 'modulo', h('form', { onsubmit: submit, novalidate: true },
      h('div', { cls: 'testa' }, h('h1', {}, editing ? 'Modifica prodotto' : 'Metti via il prodotto'), h('div', { cls: 'fila' }, h('button', { cls: 'btn pieno' }, editing ? 'Salva modifiche' : 'Aggiungi'), btn('Annulla', close))), err, note && h('p', {}, note),
      h('div', { cls: 'foto-riga' }, frame, h('div', {}, change, said)), found,
      h('div', { cls: 'due' }, h('label', { cls: 'campo' }, h('span', {}, 'Nome'), name), h('label', { cls: 'campo' }, h('span', {}, 'Marca (facoltativa)'), maker)),
      h('div', { cls: 'due' }, h('label', { cls: 'campo' }, h('span', {}, 'Scadenza'), exp),
        h('div', { cls: 'campo' }, h('span', {}, 'Se non è giusta'), native && native.scanDate
          ? btn('Leggi la data con la fotocamera', () => native.scanDate(), 'pieno largo') : h('p', { cls: 'nota' }, 'Scegli la data o usa i pulsanti qui sotto.'))),
      hint, h('div', { cls: 'fila', style: 'margin-top:8px' },
        [-1, 1, 7].map(d => btn((d > 0 ? '+' : '−') + Math.abs(d) + (Math.abs(d) === 1 ? ' giorno' : ' giorni'), () => setExp(C.addDays(exp.value || today, d))))),
      h('div', { cls: 'due' }, h('label', { cls: 'campo' }, h('span', {}, 'Tipo di cibo'), kind), h('label', { cls: 'campo' }, h('span', {}, 'Quantità'), qty)),
      h('div', { cls: 'campo' }, h('span', {}, 'Dove lo metti'), places)
      ));
    if (!p.name) name.focus();
  }

  // ---- Uscita ----
  function take(it, type, then) {
    if (!db.items.some(x => x.id === it.id)) { close(); toast(C.fullName(it) + ': già tolto da un altro dispositivo.'); return; }
    const copy = Object.assign({}, it, { qty: 1 }), seen = db.seen[it.id], entry = { id: newId(), name: it.name, food: it.food, type: type, date: C.todayStr() };
    if (it.qty > 1) it.qty--; else { db.items = db.items.filter(x => x.id !== it.id); delete db.seen[it.id]; }
    db.log.push(entry);
    // Annulla rimette solo questo pezzo: nel frattempo gli altri dispositivi possono aver cambiato il resto.
    const undo = () => {
      const now = db.items.filter(x => x.id === it.id)[0];
      if (now) now.qty++; else db.items.push(copy);
      if (seen !== undefined) db.seen[it.id] = seen;
      db.log = db.log.filter(l => l.id !== entry.id); save(); if (sheetName === 'alert') close(); else render();
    };
    save(); then();
    toast(C.fullName(it) + (type === 'c' ? ': consumato.' : ': buttato.'), undo);
  }
  function toShop(name, it) {
    if (db.shop.some(s => !s.done && s.name.toLowerCase() === name.toLowerCase())) { toast(name + ' è già nella lista.'); return; }
    const s = { id: newId(), name: name, done: false };
    if (it && it.nofoto) s.nofoto = true; else if (it && it.img) s.img = it.img;
    db.shop.push(s); save(); toast(name + ' aggiunto alla spesa.');
  }
  function itemSheet(it) {
    const f = kindOf(it.food), today = C.todayStr();
    const rec = it.exp >= today ? C.rankRecipes(RECIPES, db.items, today, it.food).slice(0, 3) : [];
    sheet('item', '', h('div', { cls: 'scheda', style: 'margin:0 0 16px' }, h('div', { cls: 'vetrina' }, pic(it)), h('div', {},
      h('h2', {}, it.name), brand(it), tag(it),
      h('p', {}, 'Scadenza: ' + longDate(it.exp) + (it.est ? ' (stimata)' : '')),
      h('p', {}, 'Inserito il ' + longDate(it.added) + ' in ' + (PLACES[it.place] || PLACES.frigo).toLowerCase() + (it.qty > 1 ? ', ' + it.qty + ' pezzi' : '')))),
      h('p', {}, advice(it, f, today)), credit(it),
      h('div', { cls: 'fila', style: 'margin-top:14px' }, rec.map(x => btn(x.r.n, () => recipeSheet(x)))),
      h('div', { cls: 'fila azioni' }, outButtons(it, f, today, close),
        btn('Alla spesa', () => toShop(C.fullName(it), it)), btn('Modifica', () => form(it)), btn('Chiudi', close)));
  }
  function credit(it) {
    const u = it.nofoto ? '' : Foto.safe(it.img) || finder.known(it), from = Foto.source(u);
    return from && h('p', { cls: 'nota crediti' }, 'Foto: ', native ? from : h('a', { href: /Wiki/.test(from) ? window.Config.credits : 'https://it.openfoodfacts.org', target: '_blank', rel: 'noopener' }, from));
  }
  // Per un deperibile scaduto l'azione in evidenza è buttarlo.
  function outButtons(it, f, today, then) {
    const bad = it.exp < today && f.s;
    const c = btn('Consumato', () => take(it, 'c', then), bad ? '' : 'pieno'), b = btn('Buttato', () => take(it, 'b', then), bad ? 'pieno' : 'rosso');
    return bad ? [b, c] : [c, b];
  }
  function advice(it, f, today) {
    if (it.exp >= today) return f.tip;
    if (f.nf) return 'La data è passata: controlla la confezione prima di usarlo. ' + f.tip;
    return f.s ? 'È un cibo deperibile: se sulla confezione c\'è "da consumare entro", non mangiarlo.'
      : 'Guarda la confezione: con "preferibilmente entro" può essere ancora buono; con "da consumare entro" va buttato.';
  }

  // ---- Pop-up scadenze ----
  let current = [];
  function checkAlerts() {
    if (sheetName || Date.now() < db.snooze) return;
    const due = C.dueAlerts(db.items, db.seen, C.todayStr());
    if (due.length) { current = due.map(i => i.id); alertSheet(); }
  }
  function snooze() { db.snooze = Date.now() + 4 * 36e5; save(); close(); toast('Te lo ricordo tra 4 ore.'); }
  function alertSheet() {
    const today = C.todayStr(), list = db.items.filter(i => current.indexOf(i.id) >= 0).sort(C.byExp);
    if (!list.length) { close(); return; }
    const again = () => alertSheet(), bad = list.filter(i => i.exp < today).length;
    sheet('alert', 'avviso', h('div', { cls: 'striscia' }, h('h1', {}, bad === list.length ? 'Controlla questi prodotti scaduti' : list.length === 1 ? 'Un prodotto da usare presto' : list.length + ' prodotti da controllare'),
        btn('Ho visto', () => { C.markSeen(list, db.seen, today); save(); close(); })),
      list.map(it => {
        const f = kindOf(it.food);
        const rec = it.exp >= today ? C.rankRecipes(RECIPES, db.items, today, it.food).slice(0, 2) : [];
        return h('div', { cls: 'scheda' }, h('div', { cls: 'vetrina' }, pic(it)), h('div', {}, h('h2', {}, it.name), brand(it), tag(it), h('p', {}, advice(it, f, today)),
          rec.length > 0 && h('div', { cls: 'fila', style: 'margin-bottom:4px' }, rec.map(x => btn(x.r.n, () => recipeSheet(x, again)))),
          h('div', { cls: 'fila' }, outButtons(it, f, today, again))));
      }),
      h('div', { cls: 'fila azioni' }, btn('Ricordamelo tra 4 ore', snooze)));
  }

  // ---- Ricette ----
  function recipeSheet(x, back) {
    const r = x.r;
    sheet(back ? 'alert' : 'recipe', '', cloth(r), h('h1', {}, r.n), h('p', { cls: 'nota' }, r.t + ' minuti, dosi per 4'),
      x.have.length > 0 && [h('h2', { style: 'margin-top:16px' }, 'Hai già'), h('div', { cls: 'hai' }, x.have.map(i => h('div', {}, pic(i), h('span', { cls: 'nome' }, C.fullName(i)), tag(i))))],
      h('h2', { style: 'margin-top:16px' }, 'Ingredienti'), h('ul', {}, r.i.map(i => h('li', {}, i))),
      h('h2', {}, 'Preparazione'), h('ol', {}, r.s.map(s => h('li', {}, s))),
      h('div', { cls: 'fila azioni' }, x.miss.length > 0 && btn('Metti in lista ciò che manca', () => {
        x.miss.forEach(k => toShop(FOODS[k].n)); toast('Aggiunto alla spesa: ' + x.miss.map(k => FOODS[k].n).join(', '));
      }, 'pieno'), btn(back ? 'Torna all\'avviso' : 'Chiudi', back || close)));
    backTo = back || null;
  }

  // ---- Schermate ----
  let view = 'frigo', filter = 'tutto', drawnDay = '';
  function head(title, sub, action) { return h('div', { cls: 'testa' }, h('div', {}, h('h1', {}, title), h('p', {}, sub)), action); }
  // La ricetta più urgente, solo se serve a salvare qualcosa entro 3 giorni.
  function idea() {
    const today = C.todayStr(), x = C.rankRecipes(RECIPES, db.items, today)[0];
    if (!x || !x.have.some(i => C.level(i.exp, today))) return null;
    return h('button', { type: 'button', cls: 'idea', onclick: () => recipeSheet(x) }, x.r.k.slice(0, 2).map(k => icon(k)),
      h('div', {}, h('h2', {}, 'Idea per oggi: ' + x.r.n.toLowerCase()), h('p', {}, 'Usa ' + x.have.map(C.fullName).join(', '))), h('strong', {}, 'Vedi ricetta'));
  }
  const scene = () => view === 'frigo' ? (filter === 'tutto' ? 'frigo' : filter) : view === 'ricette' ? 'cucina' : 'porta';
  const views = {
    frigo: () => {
      const today = C.todayStr(), d = new Date(), items = db.items.filter(i => filter === 'tutto' || i.place === filter).sort(C.byExp);
      const soon = items.filter(i => i.exp >= today && i.exp <= C.addDays(today, 1)).length, bad = items.filter(i => i.exp < today).length;
      const title = bad ? (bad === 1 ? 'Un prodotto è scaduto' : bad + ' prodotti sono scaduti')
        : soon ? (soon === 1 ? 'Una cosa da usare entro domani' : soon + ' cose da usare entro domani')
          : items.length ? 'Niente scade entro domani' : filter === 'freezer' ? 'Il freezer è vuoto' : filter === 'dispensa' ? 'La dispensa è vuota' : 'Il frigo è vuoto';
      const shelf = (name, list) => list.length > 0 && h('section', { cls: 'ripiano' }, h('h2', {}, name), h('div', { cls: 'merce' }, list.map(it =>
        h('button', { type: 'button', cls: 'cosa', onclick: () => itemSheet(it) }, h('span', { cls: 'palco' }, pic(it), it.qty > 1 && h('span', { cls: 'pezzi' }, '×' + it.qty)),
          h('span', { cls: 'cartellino' }, h('span', { cls: 'nome' }, it.name), brand(it), tag(it))))));
      const upTo = (a, b) => items.filter(i => { const n = C.daysBetween(today, i.exp); return n >= a && n <= b; });
      return [head(title, GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()], h('div', { cls: 'fila' }, btn('Aggiungi senza codice', () => addSheet(false)), btn(db.sync ? 'Dispositivi' : 'Collega dispositivi', () => link.open()))),
      h('div', { cls: 'fila scelta' }, ['tutto'].concat(Object.keys(PLACES)).map(k => h('button', { type: 'button', 'aria-pressed': String(k === filter), onclick: () => { filter = k; render(); } }, PLACES[k] || 'Tutto'))),
      filter === 'tutto' && idea(),
      shelf('Scaduti', upTo(-1e6, -1)), shelf('Da usare subito', upTo(0, 3)), shelf('Entro due settimane', upTo(4, 14)), shelf('Con calma', upTo(15, 1e6)),
      !items.length && h('section', { cls: 'ripiano' }, h('div', { cls: 'merce' }, h('p', { cls: 'vuoto' }, db.items.length ? 'Qui non c\'è nulla.' : 'Tocca Scansiona e inquadra il codice a barre del primo prodotto.')))];
    },
    ricette: () => {
      const list = C.rankRecipes(RECIPES, db.items, C.todayStr());
      const cards = list.length ? list : RECIPES.map(r => ({ r: r, have: [], miss: r.k }));
      return [head('Cosa cucino?', list.length ? 'Prima le ricette che usano ciò che scade prima.' : 'Aggiungi prodotti e metterò in cima le ricette adatte.'),
      h('div', { cls: 'ricette' }, cards.map(x => h('button', { type: 'button', cls: 'ricetta', onclick: () => recipeSheet(x) }, cloth(x.r), h('h2', {}, x.r.n),
        x.have.length > 0 && h('span', { cls: 'usa' }, 'Usa ' + x.have.map(i => C.fullName(i) + ' (' + when(i.exp) + ')').join(', ')),
        x.miss.length > 0 && h('span', {}, 'Serve: ' + x.miss.map(k => FOODS[k].n.toLowerCase()).join(', ')), h('small', {}, x.r.t + ' minuti'))))];
    },
    spesa: () => {
      const input = h('input', { type: 'text', maxlength: 80, placeholder: 'Cosa manca?', 'aria-label': 'Cosa manca?' });
      const todo = db.shop.filter(s => !s.done).length, done = db.shop.length - todo;
      return [head('Lista della spesa', todo === 1 ? 'Una cosa da comprare' : todo + ' cose da comprare', done > 0 && btn('Togli i comprati', () => { db.shop = db.shop.filter(s => !s.done); save(); render(); })),
      h('div', { cls: 'foglietto' }, h('form', { cls: 'aggiungi', onsubmit: e => { e.preventDefault(); const v = input.value.trim(); if (v) { toShop(v); render(); } } }, input, h('button', { cls: 'btn pieno' }, 'Aggiungi')),
        db.shop.length ? h('ul', { cls: 'righe' }, db.shop.map(s => h('li', {}, pic({ name: s.name, food: C.guessFood(s.name, [], FOODS), img: s.img, nofoto: s.nofoto }), h('button', { type: 'button', cls: 't ' + (s.done ? 'fatto' : ''), 'aria-pressed': String(s.done), onclick: () => { s.done = !s.done; save(); render(); } }, s.name),
          btn(s.done ? 'Rimetti' : 'Comprato', () => { s.done = !s.done; save(); render(); })))) : h('p', {}, 'La lista è vuota. Puoi aggiungere anche dalla scheda di un prodotto o da una ricetta.'))];
    },
    sprechi: () => {
      const month = C.todayStr().slice(0, 7), log = db.log.filter(l => l.date.slice(0, 7) === month), thrown = log.filter(l => l.type === 'b'), count = {};
      const eaten = log.length - thrown.length;
      thrown.forEach(l => { const k = FOODS[l.food] ? l.food : 'altro'; count[k] = (count[k] || 0) + 1; });
      return [head(!log.length ? 'Ancora niente da contare' : thrown.length ? (thrown.length === 1 ? 'Buttato 1 prodotto su ' : 'Buttati ' + thrown.length + ' prodotti su ') + log.length : 'Nessuno spreco questo mese', 'Conteggio di ' + MESI[+month.slice(5) - 1]),
      h('div', { cls: 'foglietto' },
        log.length > 0 && h('div', { cls: 'barra' }, eaten > 0 && h('span', { style: 'flex:' + eaten }, eaten + (eaten === 1 ? ' consumato' : ' consumati')), thrown.length > 0 && h('span', { cls: 'via', style: 'flex:' + thrown.length }, thrown.length + (thrown.length === 1 ? ' buttato' : ' buttati'))),
        thrown.length ? [h('h2', {}, 'Cosa butti più spesso'), h('ul', { cls: 'righe' }, Object.keys(count).sort((a, b) => count[b] - count[a]).map(k => h('li', {}, icon(k), h('span', { cls: 't' }, FOODS[k].n), h('strong', {}, count[k]))))]
          : h('p', {}, log.length ? 'Tutto quello che è uscito dal frigo è stato consumato.' : 'Quando togli un prodotto, tocca Consumato o Buttato: qui vedrai il risultato.'))];
    }
  };
  function render() {
    drawnDay = C.todayStr(); finder.drop();
    const nav = $('nav'), main = $('main'); nav.textContent = '';
    [['frigo', 'Frigo'], ['ricette', 'Ricette'], ['spesa', 'Spesa'], ['sprechi', 'Sprechi']].forEach(v => {
      const b = h('button', { type: 'button', 'aria-current': v[0] === view ? 'page' : null, onclick: () => go(v[0]) }); b.innerHTML = window.Icons(v[0]); b.appendChild(document.createTextNode(v[1])); nav.appendChild(b);
    });
    const s = h('button', { type: 'button', cls: 'scan', onclick: startScan }); s.innerHTML = window.Icons('scan'); s.appendChild(document.createTextNode('Scansiona')); nav.appendChild(s);
    const y = main.scrollTop; main.textContent = ''; main.className = 'scena-' + scene();
    const add = c => { if (Array.isArray(c)) c.forEach(add); else if (c) main.appendChild(c); };
    add(views[view]()); main.scrollTop = y;
  }
  function go(v) { view = v; render(); $('main').scrollTop = 0; }

  function tick() { if (!sheetName) { if (drawnDay !== C.todayStr()) render(); checkAlerts(); } }
  setInterval(tick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  // Arrivano modifiche da un altro dispositivo: si ridisegna senza perdere ciò che si sta scrivendo.
  function remote() {
    const old = $('main').querySelector('input'), text = old && old.value, focus = old && document.activeElement === old;
    render();
    const now = $('main').querySelector('input'); if (now && old) { now.value = text; if (focus) now.focus(); }
    if (sheetName === 'alert' && !backTo && current.some(id => !db.items.some(i => i.id === id))) alertSheet();
    checkAlerts();
  }
  store();
  link = window.Link({ db: () => db, save: save, store: store, remote: remote, h: h, btn: btn, sheet: sheet, close: close, toast: toast, camera: camera });
  render(); link.fromUrl();
  if (!native && location.protocol === 'https:' && navigator.serviceWorker) navigator.serviceWorker.register('sw.js');
  // Lo sportello si apre, poi arrivano gli avvisi.
  setTimeout(() => { const d = $('porta'); if (d) d.parentNode.removeChild(d); if (!sheetName) checkAlerts(); }, 2000);
})();
