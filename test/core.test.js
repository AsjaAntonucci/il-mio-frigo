const test = require('node:test'), a = require('node:assert');
const C = require('../app/js/core.js'), D = require('../app/js/data.js');
const T = '2026-12-30';
test('giorni attraverso anno, bisestile e ora legale', () => {
  a.equal(C.addDays(T, 3), '2027-01-02');
  a.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  a.equal(C.daysBetween('2027-03-27', '2027-03-29'), 2);
  a.equal(C.daysBetween(T, '2026-12-29'), -1);
});
test('lettura della data stampata', () => {
  const p = s => C.parsePrintedDate(s, T);
  a.equal(p('Da consumarsi entro 05/01/27 L.2231 14:30'), '2027-01-05');
  a.equal(p('12.02.2027'), '2027-02-12');
  a.equal(p('15 GEN 2027'), '2027-01-15');
  a.equal(p('2027-04-09'), '2027-04-09');
  a.equal(p('03/27'), '2027-03-31');
  a.equal(p('02/2028'), '2028-02-29');
  a.equal(p('04/01'), '2027-01-04');
  a.equal(p('prod 20/12/26 scad 20/01/27'), '2027-01-20');
  a.equal(p('31/02/27'), null);
  a.equal(p('12/03/2012'), null);
  a.equal(p('LOTTO A55'), null);
});
test('codici a barre', () => {
  a.ok(C.validEan('8076800195057')); a.ok(!C.validEan('8076800195058'));
  a.ok(C.validEan('96385074')); a.ok(!C.validEan('abc'));
  a.ok(C.isStoreCode('2112345004567')); a.ok(!C.isStoreCode('8076800195057'));
});
test('riconosce il cibo dal nome, poi dalle categorie', () => {
  const g = (n, t) => C.guessFood(n, t || [], D.FOODS);
  a.equal(g('Latte Fresco Intero'), 'latte');
  a.equal(g('Petto di pollo'), 'pollo');
  a.equal(g('Mozzarella di latte vaccino'), 'mozzarella');
  a.equal(g('Cioccolato al latte'), 'dolci');
  a.equal(g('Passata di pomodoro'), 'passata');
  a.equal(g('Granarolo', ['en:dairies', 'en:milks']), 'latte');
  a.equal(g('Tonno all\'olio di oliva'), 'tonno');
  a.equal(g('Xyz'), 'altro');
});
test('riconosce anche dispensa, surgelati e prodotti non alimentari', () => {
  const g = (n, t) => C.guessFood(n, t || [], D.FOODS);
  Object.entries({ 'Olio extravergine di oliva': 'olio', 'Aceto balsamico': 'olio', 'Farina 00': 'farina', 'Zucchero di canna': 'farina', 'Sale grosso': 'farina', 'Caffè Oro': 'caffe', 'Tè verde': 'caffe', 'The freddo alla pesca': 'bevande', 'Tè alla pesca': 'bevande',
    'Origano': 'spezie', 'Muesli croccante': 'cereali', 'Couscous': 'cereali', 'Patatine classiche': 'snack', 'Crackers salati': 'snack', 'Mandorle sgusciate': 'snack', 'Gelato al caffè': 'gelato', 'Bastoncini Findus': 'surgelati', 'Olive verdi': 'conserve', 'Carciofini sott\'olio': 'conserve',
    'Tonno sott\'olio': 'tonno', 'Omogeneizzato alla mela': 'bimbi', 'Latte in polvere 1': 'bimbi', 'Bocconcini di manzo per gatti': 'animali', 'Detersivo piatti al limone': 'casa', 'Carta igienica': 'casa', 'Shampoo alla camomilla': 'igiene', 'Integratore di magnesio': 'integratori',
    'Nutella': 'dolci', 'Coca-Cola Zero': 'bevande', 'Bevanda di avena': 'bevande', 'Patate': 'patate', 'Salmone affumicato': 'pesce', 'Pan di Spagna': 'altro', 'Salame': 'salumi', 'Yogurt ai cereali': 'yogurt', 'Fiocchi di latte': 'latte' }).forEach(([n, k]) => a.equal(g(n), k, n));
  a.equal(g('Whiskas', ['en:pet-foods']), 'animali'); a.equal(g('Lavazza', ['en:coffees']), 'caffe');
});
test('posto proposto: i surgelati in freezer, qualunque cibo siano', () => {
  const p = (n, t) => C.guessPlace(n, t, C.guessFood(n, t, D.FOODS), D.FOODS);
  a.equal(p('Piselli surgelati'), 'freezer'); a.equal(p('Merluzzo', ['en:frozen-foods']), 'freezer'); a.equal(p('Gelato'), 'freezer');
  a.equal(p('Spaghetti'), 'dispensa'); a.equal(p('Latte'), 'frigo'); a.equal(C.guessPlace('X', null, 'inventato', D.FOODS), 'frigo');
});
test('catalogo leggibile dall\'app 3.0', () => {
  const it = { name: 'Caffè', brand: 'Illy', img: '', food: 'caffe' }, r = C.toCatalog(it, D.FOODS);
  a.equal(r.food, 'altro'); a.equal(r.cat, 'caffe'); a.deepEqual(C.fromCatalog(r), it);
  a.deepEqual(C.toCatalog({ name: 'Latte', brand: '', img: '', food: 'latte' }, D.FOODS), { name: 'Latte', brand: '', img: '', food: 'latte' });
  a.equal(C.fromCatalog({ name: 'Vecchio', food: 'pane' }).food, 'pane');
});
test('durata plausibile per ogni tipo in ogni posto', () => {
  Object.keys(D.FOODS).forEach(k => ['frigo', 'freezer', 'dispensa'].forEach(p => a.ok(C.suggestExpiry(k, p, T, D.FOODS) > T, k + ' ' + p)));
  a.ok(C.suggestExpiry('olio', 'dispensa', T, D.FOODS) > '2027-06-01'); a.ok(C.suggestExpiry('gelato', 'freezer', T, D.FOODS) > '2027-03-01');
  a.ok(C.suggestExpiry('inventato', 'frigo', T, D.FOODS) > T);
});
test('scadenza proposta', () => {
  a.equal(C.suggestExpiry('pollo', 'frigo', T, D.FOODS), '2027-01-01');
  a.ok(C.suggestExpiry('pollo', 'freezer', T, D.FOODS) > '2027-04-01');
});
test('nome con marca, mai ripetuta', () => {
  a.equal(C.fullName({ name: 'Latte intero', brand: 'Granarolo' }), 'Latte intero Granarolo');
  a.equal(C.fullName({ name: 'Mozzarella Santa Lucia', brand: 'santa lucia' }), 'Mozzarella Santa Lucia');
  a.equal(C.fullName({ name: 'Zucchine' }), 'Zucchine');
});
test('stato', () => {
  a.deepEqual([-1, 0, 1, 3, 4].map(n => C.level(C.addDays(T, n), T)), ['x', '0', '1', '3', '']);
});
test('avvisi: una volta per soglia, recupera soglie saltate, scaduti ogni giorno', () => {
  const it = { id: 'a', exp: '2027-01-02' }, seen = {};
  a.equal(C.dueAlerts([it], seen, T).length, 1);
  C.markSeen([it], seen, T);
  a.equal(C.dueAlerts([it], seen, T).length, 0);
  a.equal(C.dueAlerts([it], seen, '2026-12-31').length, 0);
  a.equal(C.dueAlerts([it], seen, '2027-01-01').length, 1);
  C.markSeen([it], seen, '2027-01-03');
  a.equal(C.dueAlerts([it], seen, '2027-01-03').length, 0);
  a.equal(C.dueAlerts([it], seen, '2027-01-04').length, 1);
  a.equal(C.dueAlerts([{ id: 'a', exp: '2027-01-05' }], seen, '2027-01-04').length, 1);
});
test('ricette: prima ciò che scade, mai prodotti scaduti', () => {
  const R = [{ n: 'A', k: ['uova'] }, { n: 'B', k: ['pollo'] }, { n: 'C', k: ['pesce'] }];
  const items = [{ food: 'uova', exp: '2027-01-20' }, { food: 'pollo', exp: '2026-12-31' }, { food: 'pesce', exp: '2026-12-29' }];
  a.deepEqual(C.rankRecipes(R, items, T).map(x => x.r.n), ['B', 'A']);
});
test('ogni cibo ha il suo disegno', () => {
  global.window = {}; require('../app/js/icons.js');
  const altro = window.Icons('altro');
  Object.keys(D.FOODS).forEach(k => { if (k !== 'altro') a.notEqual(window.Icons(k), altro, k); });
});
test('i dati delle ricette sono coerenti', () => {
  D.RECIPES.forEach(r => { r.k.forEach(k => a.ok(D.FOODS[k], r.n + ': ' + k)); a.ok(r.i.length && r.s.length && r.t); });
  Object.keys(D.FOODS).forEach(k => a.ok(D.FOODS[k].tip && D.FOODS[k].d, k));
});
