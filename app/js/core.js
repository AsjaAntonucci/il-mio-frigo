/* Logica pura: niente schermo, niente rete. Date sempre 'AAAA-MM-GG'. */
(function (root) {
  'use strict';
  const DAY = 864e5;
  const two = n => (n < 10 ? '0' : '') + n;
  const toMs = s => { const p = s.split('-'); return Date.UTC(+p[0], p[1] - 1, +p[2]); };
  const fromMs = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()); };
  const addDays = (s, n) => fromMs(toMs(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };

  function make(y, m, d) {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1) return null;
    const s = fromMs(Date.UTC(y, m - 1, d));
    return s === y + '-' + two(m) + '-' + two(d) ? s : null;
  }
  const monthEnd = (y, m) => { y = +y; if (y < 100) y += 2000; return +m >= 1 && +m <= 12 ? fromMs(Date.UTC(y, +m, 0)) : null; };

  // Legge la data stampata. Se ce n'è più d'una (produzione e scadenza) vince la più lontana.
  function parsePrintedDate(text, today) {
    const t = ' ' + String(text).toUpperCase() + ' ';
    const plausible = s => { if (!s) return false; const n = daysBetween(today, s); return n >= -60 && n <= 3650; };
    const scan = (re, fn) => {
      const out = []; let m;
      while ((m = re.exec(t))) { const s = fn(m); if (plausible(s)) out.push(s); re.lastIndex = m.index + 1; }
      return out;
    };
    const MON = { GEN: 1, FEB: 2, MAR: 3, APR: 4, MAG: 5, GIU: 6, LUG: 7, AGO: 8, SET: 9, OTT: 10, NOV: 11, DIC: 12, JAN: 1, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, DEC: 12 };
    let hits = scan(/[^\d](\d{4})[.\/\- ](\d{1,2})[.\/\- ](\d{1,2})(?!\d)/g, m => make(m[1], m[2], m[3]))
      .concat(scan(/[^\d](\d{1,2}) ?[.\/\- ] ?(\d{1,2}) ?[.\/\- ] ?(\d{4}|\d{2})(?![\d:])/g, m => make(m[3], m[2], m[1])))
      .concat(scan(/[^\d](\d{1,2})[.\/\- ]*([A-Z]{3})[A-Z]*[.\/\- ]*(\d{4}|\d{2})(?![\d:])/g, m => MON[m[2]] ? make(m[3], MON[m[2]], m[1]) : null));
    // Le date parziali valgono solo se non c'è niente che somigli a una data completa.
    if (!hits.length && !/\d{1,2} ?[.\/\-] ?\d{1,2} ?[.\/\-] ?\d{2}/.test(t)) {
      hits = scan(/[^\d](\d{1,2}) ?[.\/\-] ?(\d{4}|\d{2})(?!\d)/g, m => {
        if (+m[2] > 12) return monthEnd(m[2], m[1]);
        const y = +today.slice(0, 4), s = make(y, m[2], m[1]);
        return s && s < today ? make(y + 1, m[2], m[1]) : s;
      });
    }
    return hits.sort().pop() || null;
  }

  function validEan(code) {
    if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
    let sum = 0;
    for (let i = code.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += code[i] * w;
    return (10 - sum % 10) % 10 === +code[code.length - 1];
  }
  // Etichette stampate dalla bilancia del negozio: il codice cambia ogni volta.
  const isStoreCode = code => code.length === 13 && code[0] === '2';

  function guessFood(name, tags, foods) {
    const keys = Object.keys(foods), n = ' ' + String(name).toLowerCase() + ' ';
    const sure = keys.filter(k => foods[k].w1 && foods[k].w1.test(n))[0];
    if (sure) return sure;
    let best = 'altro', pos = Infinity;
    // Vince la parola che compare prima: "mozzarella di latte" è mozzarella.
    keys.forEach(k => { if (foods[k].w) { const i = n.search(foods[k].w); if (i >= 0 && i < pos) { pos = i; best = k; } } });
    if (best !== 'altro') return best;
    const list = (tags || []).slice().reverse();
    for (let i = 0; i < list.length; i++)
      for (let j = 0; j < keys.length; j++)
        if (foods[keys[j]].c && foods[keys[j]].c.test(list[i])) return keys[j];
    return 'altro';
  }

  // Dove va messo: ciò che è surgelato sta in freezer, qualunque cibo sia.
  function guessPlace(name, tags, food, foods) {
    if (/surgelat|congelat[ioae](?![a-z])/i.test(name) || (tags || []).indexOf('en:frozen-foods') >= 0) return 'freezer';
    return (foods[food] || foods.altro).p || 'frigo';
  }
  /* Codici imparati, condivisi anche con l'app 3.0: un tipo che non conosce le impedirebbe di aprire il modulo.
     In `food` va quindi un tipo che conosce, in `cat` quello vero. */
  function toCatalog(it, foods) {
    const r = { name: it.name, brand: it.brand, img: it.img, food: it.food };
    if ((foods[it.food] || {}).n31) { r.food = 'altro'; r.cat = it.food; }
    if (it.nofoto) r.nofoto = true;
    return r;
  }
  const fromCatalog = r => { const x = Object.assign({}, r); if (x.cat) x.food = x.cat; delete x.cat; return x; };

  function suggestExpiry(food, place, today, foods) {
    const f = foods[food] || foods.altro;
    return addDays(today, place === 'freezer' ? (f.fz || 90) : f.d);
  }

  function level(exp, today) {
    const n = daysBetween(today, exp);
    return n < 0 ? 'x' : n === 0 ? '0' : n === 1 ? '1' : n <= 3 ? '3' : '';
  }
  const seenKey = (it, today) => { const l = level(it.exp, today); return it.exp + '|' + l + (l === 'x' ? today : ''); };
  const byExp = (a, b) => a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : 0;
  const dueAlerts = (items, seen, today) => items.filter(it => level(it.exp, today) && seen[it.id] !== seenKey(it, today)).sort(byExp);
  const markSeen = (items, seen, today) => { items.forEach(it => { seen[it.id] = seenKey(it, today); }); };

  function rankRecipes(recipes, items, today, only) {
    const best = {};
    items.forEach(it => {
      if (it.exp < today) return;
      if (!best[it.food] || it.exp < best[it.food].exp) best[it.food] = it;
    });
    return recipes.map(r => {
      const have = r.k.filter(k => best[k]).map(k => best[k]), miss = r.k.filter(k => !best[k]);
      const score = have.reduce((s, it) => { const n = daysBetween(today, it.exp); return s + (n <= 1 ? 10 : n <= 3 ? 7 : n <= 7 ? 3 : 1); }, 0) - miss.length * 3;
      return { r: r, have: have, miss: miss, score: score };
    }).filter(x => x.have.length && (!only || x.r.k.indexOf(only) >= 0)).sort((a, b) => b.score - a.score);
  }

  // Nome con la marca, senza ripeterla se è già nel nome.
  function fullName(it) {
    const n = it.name, b = (it.brand || '').trim();
    return b && n.toLowerCase().indexOf(b.toLowerCase()) < 0 ? n + ' ' + b : n;
  }

  const api = { fullName, addDays, daysBetween, todayStr, parsePrintedDate, validEan, isStoreCode, guessFood, guessPlace, toCatalog, fromCatalog, suggestExpiry, level, byExp, dueAlerts, markSeen, rankRecipes };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
