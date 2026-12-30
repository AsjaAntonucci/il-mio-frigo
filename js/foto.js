/* Foto dei prodotti cercate in rete per nome e marca. Senza schermo: la rete arriva come parametro.
   Regola: meglio il disegno che la foto di un altro prodotto. */
(function (root) {
  'use strict';
  const HOSTS = /^https:\/\/(images\.open(food|beauty|products|petfood)facts\.org|(upload|thumb)\.wikimedia\.org)\//;
  const safe = u => typeof u === 'string' && HOSTS.test(u) ? u : '';
  const source = u => !safe(u) ? '' : /wikimedia/.test(u) ? 'Wikimedia Commons' : 'Open Food Facts';
  const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/thumb/';
  const curated = p => COMMONS + p[0] + '/330px-' + p[0].split('/')[2];

  // ---- Parole: senza accenti, senza quantità, singolare e plurale uguali ----
  const EMPTY = ' di del della dello dei degli delle da al allo alla ai agli alle con per in il lo la gli le un una uno e ed xx gr kg ml cl lt pz conf ';
  const FRESH = ' fresco fresca freschi fresche bio biologico biologica biologici biologiche sfuso sfusa sfusi sfuse maturo matura maturi mature ';
  const plain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = t => plain(t).split(/[^a-z0-9]+/).filter(w => w.length > 1 && EMPTY.indexOf(' ' + w + ' ') < 0 && !/^\d+(g|gr|kg|ml|cl|l|lt|pz|x\d+)?$/.test(w));
  const stem = w => w.length > 3 ? w.replace(/[aeiou]$/, '') : w;
  const stems = t => words(t).map(stem);
  // "Latte intero" + "Granarolo" e la voce di spesa "Latte intero Granarolo" condividono la stessa ricerca.
  const key = it => plain((it.name || '') + ' ' + (it.brand || '')).replace(/\s+/g, ' ').trim();

  // Prodotto sfuso o senza marca ("Mele", "Uova fresche"): foto scelta a mano.
  function generic(it, data) {
    if (words(it.brand).length) return '';
    const kinds = Object.keys(data.PHOTOS), name = String(it.name || '').trim().toLowerCase();
    const w = words(it.name).filter(x => FRESH.indexOf(' ' + x + ' ') < 0).map(stem);
    const k = kinds.filter(x => data.FOODS[x].n.toLowerCase() === name)[0]
      || (w.length === 1 && kinds.filter(x => stems(data.PHOTOS[x][1]).indexOf(w[0]) >= 0)[0]);
    return k ? curated(data.PHOTOS[k]) : '';
  }

  // Ogni archivio risponde in modo un po' diverso: qui diventano tutti { name, brand, img }.
  function parse(text) {
    const j = JSON.parse(text);
    return (j.hits || j.products || []).map(x => ({ name: String(x.product_name || ''), brand: [].concat(x.brands || []).join(' ').replace(/\bxx:/g, ''), img: safe(x.image_front_small_url) })).filter(x => x.img);
  }
  // "Coca Cola", "Coca-Cola" e "CocaCola" sono la stessa marca: parole vicine che unite danno quella cercata.
  function glued(list, target) {
    return list.some((w, i) => { let s = ''; for (let j = i; j < list.length && s.length < target.length; j++) s += list[j]; return s === target; });
  }
  // Quanto un risultato somiglia al prodotto; 0 = non è lui.
  function score(it, hit) {
    const b = stems(it.brand), all = stems(it.name), n = all.filter(w => b.indexOf(w) < 0), t = stems(hit.name + ' ' + hit.brand);
    if (!all.length) return 0;
    if (!b.every(w => t.indexOf(w) >= 0) && !glued(words(hit.name + ' ' + hit.brand), words(it.brand).join(''))) return 0;
    const found = n.filter(w => t.indexOf(w) >= 0).length;
    const extra = stems(hit.name).filter(w => n.indexOf(w) < 0 && b.indexOf(w) < 0).length;
    if (n.length && t.indexOf(n[0]) < 0) return 0;
    if (b.length ? n.length && found / n.length <= .5 : found < n.length || extra > n.length + 1) return 0;
    return 1 + (n.length ? found / n.length : 1) - Math.min(extra, 9) / 10;
  }
  const rank = (it, hits) => hits.map((x, i) => ({ x: x, i: i, s: score(it, x) })).sort((a, b) => b.s - a.s || a.i - b.i);

  const FIELDS = 'code,product_name,brands,image_front_small_url';
  const SITES = { igiene: 'beauty', casa: 'products', animali: 'petfood' };
  function url(it) {
    const q = encodeURIComponent(words(it.name + ' ' + (it.brand || '')).filter((w, i, a) => a.indexOf(w) === i).slice(0, 8).join(' ')), site = SITES[it.food];
    if (!q) return '';
    return site ? 'https://world.open' + site + 'facts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=24&fields=' + FIELDS + '&search_terms=' + q
      : 'https://search.openfoodfacts.org/search?page_size=24&langs=it&fields=' + FIELDS + '&q=' + q;
  }
  function search(get, it) {
    const u = url(it);
    if (!u) return Promise.resolve([]);
    return get(u).then(r => { if (r.status !== 200) throw new Error('stato ' + r.status); return parse(r.text); });
  }
  // La foto giusta, o '' se non c'è. Se la rete non risponde la promessa fallisce: non è un "non trovata".
  function find(get, it) {
    return search(get, it).then(hits => { const best = rank(it, hits)[0]; return best && best.s > 0 ? best.x.img : ''; });
  }
  // Foto tra cui scegliere a mano: qui vanno bene anche quelle solo simili.
  function choices(get, it, data) {
    const own = data.PHOTOS[it.food], first = [generic(it, data), own && curated(own)].filter(Boolean);
    return search(get, it).then(hits => first.concat(rank(it, hits).map(r => r.x.img)), e => { if (first.length) return first; throw e; })
      .then(l => l.filter((u, i) => l.indexOf(u) === i).slice(0, 11));
  }

  /* Ricerche in fila, una alla volta: l'archivio ne accetta circa 10 al minuto, quindi le prime `burst` partono subito
     e le altre ogni `gap` millisecondi. o = { get, data, cache() -> { chiave: { u, t } }, saved(), now(), gap, burst } */
  const DAY = 864e5, MAX = 400;
  function finder(o) {
    const burst = o.burst || 1;
    let jobs = [], busy = null, timer = null, last = o.now(), left = burst, rest = 0;
    function known(it) {
      const g = generic(it, o.data); if (g) return g;
      const c = o.cache()[key(it)];
      if (!c) return null;
      if (c.u) return safe(c.u);
      return o.now() - c.t < 14 * DAY ? '' : null; // "non trovata" si riprova dopo due settimane
    }
    function remember(k, u) {
      const c = o.cache(); c[k] = { u: u, t: o.now() };
      const all = Object.keys(c);
      if (all.length > MAX) all.sort((a, b) => c[a].t - c[b].t).slice(0, all.length - MAX).forEach(x => { delete c[x]; });
      o.saved();
    }
    function next() {
      if (busy || timer || !jobs.length) return;
      const t = o.now(); left = o.gap ? Math.min(burst, left + Math.max(0, t - last) / o.gap) : burst; last = t;
      const wait = jobs[0].now || left >= 1 ? 0 : Math.ceil((1 - left) * o.gap);
      if (wait) { timer = setTimeout(() => { timer = null; next(); }, wait); return; }
      const j = busy = jobs.shift(); left = Math.max(0, left - 1);
      find(o.get, j.it).then(u => { remember(j.k, u); j.done.forEach(f => f(u)); }, () => {
        // Rete assente o servizio occupato: pausa, poi si riparte dal prossimo ridisegno.
        rest = o.now() + 5 * 6e4; j.done.forEach(f => f('', true)); jobs.forEach(x => x.done.forEach(f => f('', true))); jobs = [];
      }).then(() => { busy = null; next(); });
    }
    // Restituisce subito la foto se è nota, altrimenti la cerca e chiama done(foto, reteAssente).
    function want(it, done, now) {
      if (!words(it.name).length) return '';
      const u = known(it); if (u !== null) return u;
      if (!now && o.now() < rest) return '';
      const k = key(it), same = busy && busy.k === k ? busy : jobs.filter(j => j.k === k)[0];
      if (same) { same.done.push(done); if (now) same.now = true; } else jobs[now ? 'unshift' : 'push']({ k: k, it: { name: it.name, brand: it.brand, food: it.food }, done: [done], now: now });
      if (now) { clearTimeout(timer); timer = null; jobs.sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0)); }
      next();
      return '';
    }
    // La schermata cambia: ciò che aspettava lascia il posto a quello che si vede ora.
    const drop = () => { jobs = jobs.filter(j => j.now); };
    return { want: want, known: known, drop: drop };
  }

  const api = { safe, source, words, key, generic, curated, parse, score, url, find, choices, finder };
  if (typeof module !== 'undefined') module.exports = api; else root.Foto = api;
})(this);
