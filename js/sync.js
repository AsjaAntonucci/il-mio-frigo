/* Sincronizzazione tra dispositivi, senza schermo.
   Ogni prodotto, voce di spesa, uscita e codice imparato è un record; vince la modifica più recente.
   I contenuti partono già cifrati: il server non vede né nomi né codici a barre. */
(function (root) {
  'use strict';
  const crypto = root.crypto || (typeof globalThis !== 'undefined' && globalThis.crypto);
  const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
  const LISTS = { i: 'items', s: 'shop', l: 'log' };

  function b64(bytes) {
    let s = ''; const a = new Uint8Array(bytes);
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const random = n => b64(crypto.getRandomValues(new Uint8Array(n)));

  // ---- Modello: db.sync = { key, token, rev, lam, recs: { id: { s: stamp, j: contenuto, d: da inviare } } } ----
  function flat(db) {
    const out = {};
    Object.keys(LISTS).forEach(k => db[LISTS[k]].forEach(x => { if (!x.id) x.id = random(9); out[k + ':' + x.id] = x; }));
    Object.keys(db.catalog).forEach(code => { out['c:' + code] = db.catalog[code]; });
    return out;
  }
  // Trova ciò che è cambiato qui dall'ultima volta e lo segna da inviare.
  function mark(db, now) {
    const y = db.sync, cur = flat(db);
    const touch = (id, j) => { y.lam = Math.max(y.lam, now) + 1; y.recs[id] = { s: y.lam, j: j, d: 1 }; };
    Object.keys(cur).forEach(id => { const j = JSON.stringify(cur[id]); if (!y.recs[id] || y.recs[id].j !== j) touch(id, j); });
    Object.keys(y.recs).forEach(id => { if (!cur[id] && y.recs[id].j !== 'null') touch(id, 'null'); });
  }
  // Applica i record ricevuti: [{ i: id, v: valore o null, s: stamp }]. Restituisce true se è cambiato qualcosa.
  function merge(db, list) {
    const y = db.sync; let changed = false;
    list.forEach(r => {
      y.lam = Math.max(y.lam, r.s);
      const old = y.recs[r.i], j = JSON.stringify(r.v);
      if (old && old.s >= r.s) return;
      y.recs[r.i] = { s: r.s, j: j };
      if (old && old.j === j) return;
      changed = true;
      const kind = r.i[0], id = r.i.slice(2);
      if (kind === 'c') { if (r.v) db.catalog[id] = r.v; else delete db.catalog[id]; return; }
      const name = LISTS[kind]; if (!name) return;
      const at = db[name].findIndex(x => x.id === id);
      if (!r.v) { if (at >= 0) db[name].splice(at, 1); if (kind === 'i') delete db.seen[id]; }
      else if (at < 0) db[name].push(r.v);
      else { const o = db[name][at]; Object.keys(o).forEach(k => delete o[k]); Object.assign(o, r.v); } // stesso oggetto: le schermate aperte restano valide
    });
    return changed;
  }

  // ---- Cifratura ----
  function keys(secret) {
    const raw = unb64(secret);
    return Promise.all([crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']),
      crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])]).then(k => ({ aes: k[0], mac: k[1] }));
  }
  function seal(k, id, j, stamp) {
    return crypto.subtle.sign('HMAC', k.mac, enc(id)).then(h => {
      const sid = b64(h).slice(0, 32), iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(sid + stamp) }, k.aes, enc('{"i":' + JSON.stringify(id) + ',"v":' + j + '}'))
        .then(c => ({ i: sid, s: stamp, d: b64(iv) + '.' + b64(c) }));
    });
  }
  function open(k, r) {
    const p = r.d.split('.');
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p[0]), additionalData: enc(r.i + r.s) }, k.aes, unb64(p[1]))
      .then(b => { const o = JSON.parse(dec(b)); o.s = r.s; return o; }).catch(() => null); // record illeggibile: si ignora
  }

  // ---- Un giro completo. call(nome, parametri) -> Promise. Restituisce { changed } o { revoked } ----
  function round(getDb, call, now) {
    const link = getDb().sync; let k, sent = [], more = false;
    return keys(link.key).then(x => {
      k = x; mark(getDb(), now());
      const dirty = Object.keys(link.recs).filter(id => link.recs[id].d);
      more = dirty.length > 400; sent = dirty.slice(0, 400).map(id => ({ id: id, s: link.recs[id].s, j: link.recs[id].j }));
      return Promise.all(sent.map(r => seal(k, r.id, r.j, r.s)));
    }).then(changes => call('frigo_sync', { p_token: link.token, p_da: link.rev, p_modifiche: changes })).then(res => {
      if (res.revocato) return { revoked: true };
      return Promise.all(res.record.map(r => open(k, r))).then(list => {
        const db = getDb(); if (db.sync !== link) return { changed: false }; // scollegato nel frattempo
        mark(db, now()); // modifiche fatte durante l'attesa
        sent.forEach(r => { const c = link.recs[r.id]; if (c && c.s === r.s) delete c.d; });
        const changed = merge(db, list.filter(Boolean)); link.rev = res.rev;
        return { changed: changed, sent: sent.length, more: more || Object.keys(link.recs).some(id => link.recs[id].d) };
      });
    });
  }

  // ---- Collegamento ----
  const fresh = (key, token) => ({ key: key, token: token, rev: 0, lam: 0, recs: {} });
  function create(call, name) {
    const token = random(32);
    return call('frigo_crea', { p_token: token, p_nome: name }).then(() => fresh(random(32), token));
  }
  function invite(call, link, web) {
    const code = random(18);
    return call('frigo_invita', { p_token: link.token, p_codice: code }).then(r => r.revocato ? { revoked: true } : { url: web + '#unisci=' + code + '.' + link.key });
  }
  function parseInvite(text) {
    const m = /#unisci=([\w-]{24})\.([\w-]{43})$/.exec(String(text).trim());
    return m ? { code: m[1], key: m[2] } : null;
  }
  function join(call, inv, name) {
    const token = random(32);
    return call('frigo_entra', { p_codice: inv.code, p_token: token, p_nome: name })
      .then(r => r.scaduto ? { error: 'Questo QR è scaduto. Creane uno nuovo sull\'altro dispositivo.' } : r.pieno ? { error: 'Ci sono già 20 dispositivi collegati. Scollegane uno.' } : { link: fresh(inv.key, token) });
  }

  const api = { mark, merge, round, create, invite, parseInvite, join };
  if (typeof module !== 'undefined') module.exports = api; else root.Sync = api;
})(this);
