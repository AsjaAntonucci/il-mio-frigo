/* Dispositivi collegati: tiene il frigo allineato e mostra le finestre per collegare e scollegare. */
window.Link = function (x) {
  'use strict';
  const S = window.Sync, cfg = window.Config, h = x.h, btn = x.btn, native = window.Android || null;
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const installed = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const myName = () => /iPad/.test(navigator.userAgent) || (iOS && navigator.platform === 'MacIntel') ? 'iPad' : iOS ? 'iPhone' : android ? (Math.min(screen.width, screen.height) >= 600 ? 'Tablet' : 'Telefono Android') : 'Computer';

  // ---- Rete ----
  let calls = 0; const waiting = {};
  window.onRpc = (id, status, text) => { if (waiting[id]) waiting[id](status, text); };
  function call(fn, body) {
    return new Promise((ok, no) => {
      const id = ++calls, answer = (status, text) => {
        if (!waiting[id]) return; delete waiting[id]; clearTimeout(timer);
        try { if (status >= 200 && status < 300) return ok(JSON.parse(text)); } catch (e) { /* risposta non valida */ }
        no(new Error('rete ' + status));
      };
      const timer = setTimeout(() => answer(0, ''), 15000); waiting[id] = answer;
      if (native && native.rpc) return native.rpc(id, cfg.api + fn, cfg.key, JSON.stringify(body));
      fetch(cfg.api + fn, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(r => r.text().then(t => answer(r.status, t))).catch(() => answer(0, ''));
    });
  }

  // ---- Allineamento ----
  let busy = false, again = false, timer, okAt = 0, online = true;
  function soon(ms) { if (x.db().sync) { clearTimeout(timer); timer = setTimeout(sync, ms); } }
  function sync() {
    clearTimeout(timer);
    if (!x.db().sync) return;
    if (busy) { again = true; return; }
    busy = true; again = false;
    S.round(x.db, call, Date.now).then(r => {
      busy = false;
      if (r.revoked) { x.db().sync = null; x.save(); x.remote(); x.toast('Questo dispositivo è stato scollegato dal frigo condiviso.'); return; }
      okAt = Date.now(); online = true;
      if (r.changed || r.sent) x.store();
      if (r.changed) x.remote();
      if (r.more || again) soon(300);
      status();
    }).catch(() => { busy = false; online = false; status(); });
  }
  setInterval(() => { if (!document.hidden) sync(); }, 10000);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('online', sync);
  const stateText = () => !online ? 'Internet non risponde: le modifiche partiranno appena torna.' : okAt ? 'Tutto aggiornato.' : 'Aggiorno…';
  function status() { const p = document.getElementById('stato-link'); if (p) p.textContent = stateText(); }

  // ---- Finestre ----
  const err = () => h('p', { cls: 'errore', role: 'alert' });
  const OFF = 'Internet non risponde. Controlla la connessione e riprova.';
  // Un tocco alla volta: il pulsante resta fermo finché la rete non risponde.
  function net(b, e, job) {
    b.disabled = true; e.textContent = '';
    job().catch(() => { e.textContent = OFF; }).then(() => { b.disabled = false; });
  }
  const version = () => h('p', { cls: 'nota', style: 'margin-top:14px' }, 'Versione ' + cfg.version);
  function open() { x.db().sync ? devices() : start(); }
  function start() {
    const e = err(), name = h('input', { type: 'text', maxlength: 40, value: myName() });
    const share = btn('Condividi questo frigo', () => net(share, e, () => S.create(call, name.value.trim() || myName()).then(l => { x.db().sync = l; x.save(); sync(); return qr(); })), 'pieno');
    x.sheet('link', '', h('h1', {}, 'Collega i dispositivi'),
      h('p', { style: 'margin-top:8px' }, 'Tablet e telefoni vedono lo stesso frigo e la stessa lista della spesa, anche fuori casa. Vanno bene Android e iPhone.'),
      h('label', { cls: 'campo' }, h('span', {}, 'Nome di questo dispositivo'), name), e,
      h('h2', { style: 'margin-top:20px' }, 'Sul primo dispositivo'), h('p', { style: 'margin:4px 0 12px' }, 'Di solito il tablet. Compare un codice QR da inquadrare con i telefoni.'), h('div', { cls: 'fila' }, share),
      h('h2', { style: 'margin-top:20px' }, 'Sugli altri'), h('p', { style: 'margin:4px 0 12px' }, 'Se il QR è già sullo schermo di un altro dispositivo.'), h('div', { cls: 'fila' }, btn('Inquadra il QR', () => scan(name.value)), btn('Incolla il link', () => paste(name.value))),
      h('p', { cls: 'nota', style: 'margin-top:18px' }, 'Prodotti, ricette usate e lista della spesa passano da internet cifrati: li leggono solo i dispositivi collegati. Per trovare le foto, nome e marca dei prodotti vengono cercati su Open Food Facts.'), version(),
      h('div', { cls: 'fila azioni' }, btn('Chiudi', x.close)));
  }
  function devices() {
    const list = h('ul', { cls: 'righe' }, h('li', {}, 'Carico l\'elenco…')), e = err();
    x.sheet('link', '', h('h1', {}, 'Dispositivi collegati'), h('p', { id: 'stato-link', cls: 'nota', role: 'status' }, stateText()), list, e, version(),
      h('div', { cls: 'fila azioni' }, btn('Aggiungi un telefono', ev => { const b = ev.currentTarget; net(b, e, qr); }, 'pieno'), btn('Chiudi', x.close)));
    const link = x.db().sync;
    call('frigo_dispositivi', { p_token: link.token }).then(r => {
      list.textContent = ''; if (r.revocato) return sync();
      r.elenco.sort((a, b) => b.io - a.io).forEach(d => {
        let sure = false;
        const b = btn('Scollega', () => {
          if (!sure) { sure = true; b.textContent = 'Tocca ancora per scollegare'; setTimeout(() => { sure = false; b.textContent = 'Scollega'; }, 4000); return; }
          net(b, e, () => call('frigo_scollega', { p_token: link.token, p_id: d.id }).then(() => {
            if (d.io) { x.db().sync = null; x.save(); x.close(); x.toast('Scollegato. I prodotti restano qui, ma non si aggiornano più.'); } else devices();
          }));
        }, 'rosso');
        list.appendChild(h('li', {}, h('span', { cls: 't' }, d.nome, h('small', { cls: 'nota', style: 'display:block' }, d.io ? 'Questo dispositivo' : seen(d.visto))), b));
      });
    }).catch(() => { list.textContent = ''; e.textContent = OFF; });
  }
  function seen(t) {
    const m = (Date.now() - new Date(t)) / 6e4;
    return m < 12 ? 'Attivo ora' : m < 60 ? 'Attivo meno di un\'ora fa' : m < 1440 ? 'Attivo oggi' : 'Attivo ' + (m < 2880 ? 'ieri' : Math.floor(m / 1440) + ' giorni fa');
  }
  function qr() {
    const link = x.db().sync;
    return S.invite(call, link, cfg.web).then(r => {
      if (r.revoked) return sync();
      const q = window.qrcode(0, 'M'); q.addData(r.url); q.make();
      const box = h('div', { cls: 'qr' }); box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
      const got = h('p', { cls: 'arrivati', role: 'status' }), e = err();
      const el = x.sheet('link', '', h('h1', {}, 'Inquadra con il telefono'), h('div', { cls: 'collega' }, box, h('div', {},
        h('p', {}, h('strong', {}, 'iPhone: '), 'apri Fotocamera, inquadra il QR e tocca il link.'),
        h('p', {}, h('strong', {}, 'Android: '), 'fai lo stesso, oppure nell\'app Il mio frigo tocca Collega dispositivi, Inquadra il QR.'),
        h('p', { cls: 'nota' }, 'Vale 10 minuti, anche per più telefoni. Mostralo solo a chi deve vedere il frigo.'), got)), e,
        h('div', { cls: 'fila azioni' }, btn('Fatto', x.close, 'pieno'), btn('Manda il link', () => send(r.url)), btn('Nuovo QR', ev => net(ev.currentTarget, e, qr))));
      let known = null;
      const look = () => {
        if (!document.body.contains(el)) return;
        call('frigo_dispositivi', { p_token: link.token }).then(l => {
          const all = l.elenco || [], fresh = known && all.filter(d => known.indexOf(d.id) < 0);
          if (!known) known = all.map(d => d.id); else if (fresh.length) got.textContent = 'Collegato: ' + fresh.map(d => d.nome).join(', ');
        }).catch(() => 0).then(() => setTimeout(look, 3000));
      };
      look();
    });
  }
  function send(url) {
    if (native && native.share) return native.share(url);
    if (navigator.share) return navigator.share({ url: url }).catch(() => 0);
    if (navigator.clipboard) return navigator.clipboard.writeText(url).then(() => x.toast('Link copiato.'), () => x.toast('Non riesco a copiare il link: usa il QR.'));
    x.toast('Usa il QR: qui il link non si può copiare.');
  }
  let wanted = '';
  function scan(name) {
    wanted = name;
    if (native && native.scanLink) return native.scanLink();
    if (!window.Camera.ok) return paste(name);
    x.camera(true, 'Inquadra il QR sull\'altro dispositivo', window.onLink);
  }
  window.onLink = text => { const inv = S.parseInvite(text); if (inv) join(inv, wanted); else { start(); x.toast('Questo non è il QR del frigo.'); } };
  function paste(name) {
    const input = h('input', { type: 'url', placeholder: cfg.web + '#unisci=…', 'aria-label': 'Link ricevuto' }), e = err();
    x.sheet('link', '', h('h1', {}, 'Incolla il link'), h('p', { style: 'margin:8px 0 14px' }, 'È quello inviato con "Manda il link" dall\'altro dispositivo.'),
      h('form', { cls: 'aggiungi', onsubmit: ev => { ev.preventDefault(); const inv = S.parseInvite(input.value); if (inv) join(inv, name); else e.textContent = 'Il link non è completo. Copialo di nuovo per intero.'; } }, input, h('button', { cls: 'btn pieno' }, 'Collega')), e,
      h('div', { cls: 'fila azioni' }, btn('Indietro', start)));
  }
  function join(inv, name) {
    if (x.db().sync) { devices(); x.toast('Questo dispositivo è già collegato a un frigo. Scollegalo prima di cambiarlo.'); return; }
    const e = err(), n = h('input', { type: 'text', maxlength: 40, value: (name || '').trim() || myName() }), have = x.db().items.length;
    const b = btn('Collega', () => net(b, e, () => S.join(call, inv, n.value.trim() || myName()).then(r => {
      if (r.error) { e.textContent = r.error; return; }
      x.db().sync = r.link; x.save(); x.close(); x.toast('Collegato. Carico il frigo…'); sync();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    })), 'pieno');
    x.sheet('link', '', h('h1', {}, 'Collega questo dispositivo'), h('p', { style: 'margin-top:8px' }, 'Vedrai lo stesso frigo degli altri dispositivi.' + (have ? ' I prodotti già presenti qui si aggiungono a quelli condivisi.' : '')),
      h('label', { cls: 'campo' }, h('span', {}, 'Nome di questo dispositivo'), n), e,
      !native && android ? h('p', { cls: 'nota', style: 'margin-top:14px' }, 'Per ricevere gli avvisi anche ad app chiusa, installa ', h('a', { href: cfg.web + 'frigo.apk' }, 'l\'app per Android'), ' e inquadra il QR da lì.') : null,
      h('div', { cls: 'fila azioni' }, b, btn('Annulla', x.close)));
  }
  // Su iPhone l'icona in Home ha una memoria separata da Safari: ci si collega da lì.
  function iphone(inv) {
    x.sheet('link', '', h('h1', {}, 'Metti il frigo sull\'iPhone'), h('ol', { style: 'margin-top:14px' },
      h('li', {}, 'Tocca Condividi, poi "Aggiungi alla schermata Home".'), h('li', {}, 'Apri Il mio frigo dalla nuova icona.'), h('li', {}, 'Tocca Collega dispositivi, poi Inquadra il QR.')),
      h('p', { cls: 'nota' }, 'Se ti serve solo per poco, puoi usarlo in Safari: dopo una settimana senza aprirlo, però, potrebbe scollegarsi.'),
      h('div', { cls: 'fila azioni' }, btn('Ho capito', x.close, 'pieno'), btn('Usa in Safari', () => join(inv))));
  }
  function fromUrl() {
    const inv = S.parseInvite(location.href); if (!inv) return false;
    history.replaceState(null, '', location.pathname);
    if (iOS && !installed) iphone(inv); else join(inv);
    return true;
  }
  window.addEventListener('hashchange', fromUrl);
  sync();
  return { open: open, changed: () => soon(500), fromUrl: fromUrl };
};
