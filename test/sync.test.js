// Prova contro l'archivio vero: crea una casa di prova e alla fine la cancella.
const test = require('node:test'), a = require('node:assert');
const S = require('../app/js/sync.js'), cfg = require('../app/js/config.js');
const wire = [];
const call = (fn, body) => { const t = JSON.stringify(body); wire.push(t); return fetch(cfg.api + fn, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: t }).then(async r => { if (!r.ok) throw new Error(r.status + ' ' + await r.text()); return r.json(); }); };
const dev = () => ({ items: [], shop: [], log: [], seen: {}, catalog: {}, sync: null });
const go = async (d, skew) => { let r; do { r = await S.round(() => d, call, () => Date.now() + (skew || 0)); } while (r.more); return r; };
const names = d => d.items.map(i => i.name + i.qty).sort();

test('tablet, Android e iPhone sullo stesso frigo', async () => {
  const T = dev(), A = dev(), I = dev();
  T.items.push({ id: 'latte', name: 'Latte Granarolo', qty: 2, exp: '2027-01-02' }); T.catalog['8076800195057'] = { name: 'Spaghetti' }; T.log.push({ name: 'Uova', type: 'c' });
  I.items.push({ id: 'mele', name: 'Mele', qty: 5 }); // l'iPhone aveva già qualcosa di suo
  T.sync = await S.create(call, 'Tablet');
  try {
    const inv = S.parseInvite((await S.invite(call, T.sync, cfg.web)).url);
    a.ok(inv); a.equal(S.parseInvite('https://esempio.it/#altro'), null);
    A.sync = (await S.join(call, inv, 'Telefono Android')).link; I.sync = (await S.join(call, inv, 'iPhone')).link;
    a.ok((await S.join(call, { code: 'x'.repeat(24), key: inv.key }, 'Intruso')).error);
    await go(T); await go(A); await go(I); await go(T); await go(A);
    for (const d of [T, A, I]) { a.deepEqual(names(d), ['Latte Granarolo2', 'Mele5']); a.equal(d.catalog['8076800195057'].name, 'Spaghetti'); a.equal(d.log.length, 1); }
    // Modifica, cancellazione, spesa; l'oggetto aperto a schermo resta lo stesso.
    const open = T.items.find(i => i.id === 'latte');
    A.items.find(i => i.id === 'latte').qty = 1; I.items = I.items.filter(i => i.id !== 'mele'); I.shop.push({ id: 's', name: 'Pane', done: false });
    await go(A); await go(I); await go(T); await go(A);
    a.deepEqual(names(T), ['Latte Granarolo1']); a.deepEqual(names(A), ['Latte Granarolo1']); a.equal(open.qty, 1); a.equal(A.shop[0].name, 'Pane');
    // Orologio del tablet indietro di un anno: la sua modifica, fatta dopo, deve vincere lo stesso.
    T.items[0].qty = 7; await go(T, -365 * 864e5); await go(I); a.deepEqual(names(I), ['Latte Granarolo7']);
    // Senza rete: le modifiche partono dopo, e cancellare vince sulla copia vecchia.
    await a.rejects(S.round(() => A, () => Promise.reject(new Error('rete')), Date.now)); A.items = [];
    await a.rejects(S.round(() => A, () => Promise.reject(new Error('rete')), Date.now));
    await go(A); await go(T); a.deepEqual(names(T), []);
    // Annulla: il prodotto torna ovunque.
    T.items.push({ id: 'latte', name: 'Latte', qty: 1 }); await go(T); await go(A); a.deepEqual(names(A), ['Latte1']);
    // Molti record in una volta.
    for (let i = 0; i < 900; i++) I.log.push({ id: 'l' + i, name: 'x', type: 'c' });
    await go(I); await go(T); a.equal(T.log.length, 901);
    // In rete non passano mai nomi, codici a barre o la chiave.
    const all = wire.join(''); ['Granarolo', 'Mele', 'Spaghetti', '8076800195057', inv.key].forEach(s => a.ok(!all.includes(s), s));
    // Scollegare l'iPhone lo taglia fuori, gli altri continuano.
    const list = (await call('frigo_dispositivi', { p_token: T.sync.token })).elenco; a.equal(list.length, 3);
    await call('frigo_scollega', { p_token: T.sync.token, p_id: list.find(d => d.nome === 'iPhone').id });
    a.ok((await go(I)).revoked); a.ok(!(await go(A)).revoked);
    a.ok((await S.join(call, inv, 'Di nuovo')).error); // il vecchio QR non vale più
  } finally {
    const l = (await call('frigo_dispositivi', { p_token: T.sync.token })).elenco.sort((x, y) => x.io - y.io);
    for (const d of l) await call('frigo_scollega', { p_token: T.sync.token, p_id: d.id });
  }
});
test('le tabelle non sono raggiungibili direttamente', async () => {
  const base = cfg.api.replace('rpc/', '');
  for (const h of [{}, { 'Accept-Profile': 'frigo' }]) for (const t of ['record', 'dispositivo', 'casa'])
    a.ok((await fetch(base + t + '?select=*', { headers: Object.assign({ apikey: cfg.key }, h) })).status >= 400);
});
