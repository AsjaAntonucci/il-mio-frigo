const test = require('node:test'), a = require('node:assert');
const F = require('../app/js/foto.js'), D = require('../app/js/data.js');
const IMG = 'https://images.openfoodfacts.org/images/products/1/', hit = (n, b, i) => ({ product_name: n, brands: b, image_front_small_url: IMG + i + '.jpg' });
const reply = (...h) => () => Promise.resolve({ status: 200, text: JSON.stringify({ hits: h }) });

test('solo indirizzi https dei servizi previsti', () => {
  a.ok(F.safe(IMG + 'a.jpg')); a.ok(F.safe('https://images.openbeautyfacts.org/x.jpg')); a.ok(F.safe('https://upload.wikimedia.org/x.jpg'));
  ['http://images.openfoodfacts.org/a.jpg', 'https://images.openfoodfacts.org.male.it/a.jpg', 'https://esempio.it/a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AA', '', null, undefined, {}].forEach(u => a.equal(F.safe(u), '', String(u)));
});
test('freschi senza marca: foto curata, singolare o plurale', () => {
  const g = (n, b) => F.generic({ name: n, brand: b }, D);
  ['Mele', 'mela', 'Uova fresche', 'Zucchine', 'Zucchina bio', 'Spinaci, bietole', 'Mele e pere', 'Passata e pelati'].forEach(n => a.match(g(n), /^https:\/\/upload\.wikimedia\.org\//, n));
  ['Pere', 'Latte intero', 'Riso soffiato', 'Altro', 'Avanzi cucinati', ''].forEach(n => a.equal(g(n), '', n));
  a.equal(g('Mele', 'Melinda'), '');
});
test('ogni foto curata è di un tipo esistente e ha un indirizzo valido', () => {
  Object.keys(D.PHOTOS).forEach(k => { a.ok(D.FOODS[k], k); a.match(F.curated(D.PHOTOS[k]), /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/\w\/\w\w\/[^/]+\/330px-[^/]+$/, k); });
  const credits = require('node:fs').readFileSync(__dirname + '/../docs/crediti-foto.md', 'utf8');
  Object.keys(D.PHOTOS).forEach(k => a.ok(credits.includes('| ' + k + ' |'), 'manca il credito di ' + k));
});
test('prende il prodotto giusto, non il primo', async () => {
  const get = reply(hit('Latte di riso', ['xx:Granarolo'], 'riso'), hit('Latte intero', ['xx:Parmalat'], 'altra'), hit('Latte intero alta qualità', ['xx:Granarolo'], 'giusta'));
  a.equal(await F.find(get, { name: 'Latte intero', brand: 'Granarolo' }), IMG + 'giusta.jpg');
});
test('meglio nessuna foto che quella sbagliata', async () => {
  a.equal(await F.find(reply(hit('Latte di riso', ['xx:Granarolo'], 'x')), { name: 'Latte intero', brand: 'Granarolo' }), '');
  a.equal(await F.find(reply(hit('Tortellini', ['xx:Rana'], 'x')), { name: 'Tortellini', brand: 'Fini' }), '');
  a.equal(await F.find(reply(hit('Riso soffiato al cioccolato con nocciole e miele', [], 'x')), { name: 'Miele' }), '');
  a.equal(await F.find(reply(), { name: 'Lasagne di casa' }), '');
});
test('marche con trattino, unite o già nel nome', async () => {
  a.ok(await F.find(reply(hit('Pan di stelle', ['xx:mulino-bianco'], 'x')), { name: 'Pan di Stelle', brand: 'Mulino Bianco' }));
  a.ok(await F.find(reply(hit('CocaCola Zero', ['xx:CocaCola'], 'x')), { name: 'Coca Cola Zero', brand: 'Coca Cola' }));
  a.ok(await F.find(reply(hit('Mozzarella Santa Lucia', ['xx:Galbani'], 'x')), { name: 'Mozzarella Santa Lucia', brand: 'Santa Lucia' }));
});
test('una marca corta non vale se è dentro un\'altra parola', async () => {
  a.equal(await F.find(reply(hit('Petto di pollo', ['xx:Caiazzo'], 'x')), { name: 'Petto di pollo', brand: 'Aia' }), '');
  a.ok(await F.find(reply(hit('Petto di pollo', ['xx:AIA'], 'x')), { name: 'Petto di pollo', brand: 'Aia' }));
});
test('risposte incomplete o strane non rompono nulla', async () => {
  a.deepEqual(F.parse('{}'), []); a.deepEqual(F.parse('{"hits":[{},{"product_name":null,"brands":null}]}'), []);
  a.equal(F.parse(JSON.stringify({ products: [{ product_name: 'Sapone', brands: 'Dove', image_front_small_url: 'https://images.openbeautyfacts.org/a.jpg' }] }))[0].brand, 'Dove');
  await a.rejects(F.find(() => Promise.resolve({ status: 503, text: '' }), { name: 'Pane integrale' }));
});
test('la ricerca parte con parole pulite, nell\'archivio giusto', () => {
  a.match(F.url({ name: 'Caffè "Oro": 250 g', brand: 'Lavazza', food: 'caffe' }), /^https:\/\/search\.openfoodfacts\.org\/.*&q=caffe%20oro%20lavazza$/);
  a.match(F.url({ name: 'Shampoo', food: 'igiene' }), /openbeautyfacts/); a.match(F.url({ name: 'Detersivo', food: 'casa' }), /openproductsfacts/);
  a.equal(F.url({ name: '...' }), '');
});
test('scelta a mano: foto del tipo per prima, nessun doppione, massimo 11', async () => {
  const l = await F.choices(reply(...Array.from({ length: 30 }, (_, i) => hit('Mele ' + i, [], i % 20))), { name: 'Mele', food: 'mele' }, D);
  a.equal(l.length, 11); a.equal(new Set(l).size, 11); a.match(l[0], /wikimedia/);
  a.equal((await F.choices(() => Promise.reject(new Error('rete')), { name: 'Mele', food: 'mele' }, D)).length, 1);
  await a.rejects(F.choices(() => Promise.reject(new Error('rete')), { name: 'Xyz', food: 'altro' }, D));
});
const finder = (get, gap) => { const cache = {}, st = { t: 1e12, saves: 0 }; return { cache, st, f: F.finder({ get, data: D, cache: () => cache, saved: () => { st.saves++; }, now: () => st.t, gap: gap || 0 }) }; };
const ask = (f, it, now) => new Promise(ok => { const u = f.want(it, (x, off) => ok([x, off]), now); if (u) ok([u, 'subito']); });
test('coda: una ricerca sola per prodotto, poi memoria', async () => {
  let n = 0; const { f, st, cache } = finder(() => { n++; return reply(hit('Pan Bauletto', ['xx:Mulino Bianco'], 'p'))(); });
  const it = { name: 'Pan bauletto', brand: 'Mulino Bianco' };
  await Promise.all([ask(f, it), ask(f, it), ask(f, { name: 'PAN  BAULETTO', brand: 'mulino bianco' })]);
  a.equal(n, 1); a.equal(st.saves, 1); a.equal(f.want(it, () => a.fail()), IMG + 'p.jpg'); a.equal(Object.keys(cache).length, 1);
});
test('coda: "non trovata" si ricorda per due settimane, la rete assente mai', async () => {
  let ok = false, n = 0; const { f, st, cache } = finder(() => { n++; return ok ? reply()() : Promise.reject(new Error('rete')); }), it = { name: 'Zuppa della nonna' };
  a.deepEqual(await ask(f, it), ['', true]); a.deepEqual(cache, {});
  await new Promise(r => setTimeout(r, 5)); f.want(it, () => a.fail()); a.equal(n, 1); // in pausa
  st.t += 6 * 6e4; ok = true; a.deepEqual(await ask(f, it), ['', undefined]); a.equal(n, 2);
  await new Promise(r => setTimeout(r, 5)); a.equal(f.known(it), ''); st.t += 15 * 864e5; a.equal(f.known(it), null);
});
test('coda: le richieste di chi sta scrivendo passano davanti', async () => {
  const seen = []; const { f } = finder(u => { seen.push(decodeURIComponent(u.split('&q=')[1])); return new Promise(r => setTimeout(() => r({ status: 200, text: '{"hits":[]}' }), 5)); });
  await Promise.all([ask(f, { name: 'Primo piatto' }), ask(f, { name: 'Secondo piatto' }), ask(f, { name: 'Urgente adesso' }, true)]);
  a.deepEqual(seen, ['primo piatto', 'urgente adesso', 'secondo piatto']);
});
test('coda: le prime subito, poi distanziate; cambiando schermata si svuota', async () => {
  const seen = [], at = Date.now(), cache = {}, f = F.finder({ get: u => { seen.push([u.split('&q=')[1], Date.now() - at]); return reply()(); }, data: D, cache: () => cache, saved: () => 0, now: Date.now, gap: 80, burst: 2 });
  ['uno', 'due', 'tre', 'quattro'].forEach(n => f.want({ name: 'piatto ' + n }, () => 0));
  await new Promise(r => setTimeout(r, 40)); a.equal(seen.length, 2);
  await new Promise(r => setTimeout(r, 75)); a.equal(seen.length, 3); f.drop();
  await new Promise(r => setTimeout(r, 160)); a.equal(seen.length, 3);
  await ask(f, { name: 'altra vista' }); a.equal(seen.length, 4);
});
test('la memoria non cresce senza limite', async () => {
  const { f, cache, st } = finder(reply()); for (let i = 0; i < 400; i++) cache['x' + i] = { u: '', t: i };
  await ask(f, { name: 'Nuovo arrivo' }); a.equal(Object.keys(cache).length, 400); a.ok(!cache.x0); a.ok(cache['nuovo arrivo']); a.ok(st.saves);
});
