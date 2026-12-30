/* Prova delle schermate in un browser vero (Edge o Chrome), senza dipendenze: tutti i flussi a cinque dimensioni, in parallelo.
   La rete esterna è simulata. Uso: node test/ui.mjs [cartella per le schermate] [solo queste dimensioni, es. 320,orizz] */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import zlib from 'node:zlib';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [out, only] = process.argv.slice(2), PORT = 8200 + process.pid % 700, HOME = 'http://localhost:' + PORT + '/';
const SIZES = [['320', 320, 568], ['390', 390, 844], ['orizz', 812, 375], ['768', 768, 1024], ['1280', 1280, 800]].filter(s => !only || only.split(',').includes(s[0]));
const W = ms => new Promise(r => setTimeout(r, ms));
if (out) fs.mkdirSync(out, { recursive: true });

// ---- Rete simulata ----
const crc = b => { let c, n = ~0; for (const x of b) { c = (n ^ x) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; n = n >>> 8 ^ c; } return ~n >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), d.length + 8); return o; };
const png = (r, g, b) => { const h = Buffer.alloc(13); h.writeUInt32BE(60); h.writeUInt32BE(90, 4); h[8] = 8; h[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(90).fill(Buffer.concat([Buffer.from([0]), Buffer.concat(Array(60).fill(Buffer.from([r, g, b])))]))))), chunk('IEND', Buffer.alloc(0))]); };
const IMG = 'https://images.openfoodfacts.org/images/products/', hit = (n, b, i) => ({ code: '1', product_name: n, brands: ['xx:' + b], image_front_small_url: IMG + i + '.jpg' });
const HITS = [hit('Caffè Oro', 'Lavazza', 'oro'), hit('Caffè Rosso', 'Lavazza', 'rosso'), hit('Latte intero', 'Granarolo', 'latte'), hit('Pancarré', 'Mulino Bianco', 'pan'), hit('Yogurt greco', 'Fage', 'yo')];
const CODES = { 8076800195057: { product_name: 'Spaghetti n.5', brands: 'Barilla, Altro', categories_tags: ['en:pastas'], image_front_small_url: IMG + 'spa.jpg', product_type: 'food' }, 3600542525701: { product_name: 'Ultra Doux', brands: 'Garnier', product_type: 'beauty', image_front_small_url: 'https://images.openbeautyfacts.org/x.jpg' }, 4006381333931: { product_name: 'Merluzzo', brands: 'Findus', categories_tags: ['en:frozen-foods', 'en:seafood'] } };
function answer(u, st) {
  if (st.offline) return null;
  if (/^images\.|wikimedia/.test(u.hostname)) return { type: 'image/png', body: png(u.pathname.length * 37 % 200, 120, 90) };
  if (u.hostname.startsWith('search.')) { st.searches.push(u.searchParams.get('q')); return { body: { hits: HITS } }; }
  if (u.pathname.startsWith('/cgi/')) { st.searches.push(u.hostname); return { body: { products: [] } }; }
  if (u.pathname.startsWith('/api/v2/')) { const p = CODES[/product\/(\d+)/.exec(u.pathname)[1]]; return p ? { body: { status: 1, product: p } } : { status: 404, body: { status: 0 } }; }
  const fn = u.pathname.split('/').pop(), me = { id: 'a', nome: 'Computer', visto: new Date(), io: true };
  return { body: { frigo_crea: { dispositivo: 'a' }, frigo_invita: { scade: 1 }, frigo_entra: { dispositivo: 'b' }, frigo_sync: { rev: 1, record: [] }, frigo_dispositivi: { elenco: [me, { id: 'b', nome: 'Telefono con un nome molto lungo di Asja', visto: new Date(Date.now() - 9e7), io: false }] }, frigo_scollega: { ok: true } }[fn] || {} };
}

// ---- Browser ----
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (!exe) { console.error('Serve Edge o Chrome.'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'frigo-ui-'));
const server = spawn(process.execPath, [path.join(ROOT, 'tools/serve.js')], { env: { ...process.env, PORT }, stdio: 'inherit' });
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--hide-scrollbars', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok, no) => { let s = ''; browser.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]); }); setTimeout(() => no(new Error('il browser non parte')), 15000); }));
await new Promise(r => { ws.onopen = r; });
let seq = 0; const waits = {}, sessions = {};
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const w = waits[d.id]; delete waits[d.id]; d.error ? w[1](new Error(d.error.message)) : w[0](d.result); } else if (sessions[d.sessionId]) sessions[d.sessionId](d.method, d.params); };
const send = (method, params, sessionId) => new Promise((ok, no) => { waits[++seq] = [ok, no]; ws.send(JSON.stringify({ id: seq, method, params: params || {}, sessionId })); });

const TODAY = `(n=>Core.addDays(Core.todayStr(),n))`;
async function run([name, width, height]) {
  const st = { offline: false, searches: [], errors: [] }, fails = [], phone = width < 900;
  let passed = 0, loaded = () => 0;
  const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const c = (m, p) => send(m, p, sessionId);
  sessions[sessionId] = (m, p) => {
    if (m === 'Page.loadEventFired') loaded();
    if (m === 'Runtime.exceptionThrown') st.errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m === 'Log.entryAdded' && /Content Security Policy/.test(p.entry.text)) st.errors.push(p.entry.text);
    if (m === 'Fetch.requestPaused') {
      const a = answer(new URL(p.request.url), st), cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' }];
      if (!a) c('Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' }).catch(() => 0);
      else c('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: a.status || 200, responseHeaders: [{ name: 'Content-Type', value: a.type || 'application/json' }, ...cors], body: (Buffer.isBuffer(a.body) ? a.body : Buffer.from(JSON.stringify(a.body))).toString('base64') }).catch(() => 0);
    }
  };
  await Promise.all([c('Page.enable'), c('Runtime.enable'), c('Log.enable'), c('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] })]);
  await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
  if (phone) await c('Emulation.setTouchEmulationEnabled', { enabled: true });

  const js = async e => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const ok = (v, what) => { if (v) passed++; else fails.push(what); };
  const until = async (e, what, ms = 3000) => { const end = Date.now() + ms; let v; while (!(v = await js(e)) && Date.now() < end) await W(40); ok(v, 'mai vero: ' + (what || e)); return v; };
  const open = async url => { const p = new Promise(r => { loaded = r; }); await c('Page.navigate', { url }); await p; };
  // Apre l'app con questi dati; "avvisi" aspetta che si apra lo sportello.
  const start = async (db, hash, alerts) => {
    await open(HOME + 'manifest.webmanifest'); await js(`localStorage.clear(); localStorage.setItem('frigo-v1', ${JSON.stringify(JSON.stringify(db)).replace(/"@(-?\d+)\\"/g, '"$1\\"')})`);
    await open(HOME + (hash || '')); if (alerts) await W(2100);
  };
  const txt = s => JSON.stringify(s);
  const tap = async (t, where = '') => { const r = await js(`(()=>{const b=[...document.querySelectorAll('${where} button')].filter(b=>b.textContent.trim().startsWith(${txt(t)})&&b.offsetParent).pop(); if(!b) return 0; b.scrollIntoView({block:'nearest'}); b.click(); return 1})()`); ok(r, 'manca il pulsante "' + t + '"'); await W(60); };
  const type = async (label, v) => { ok(await js(`(()=>{const i=[...document.querySelectorAll('#layer input,#layer select,main input')].find(i=>(i.closest('label')?.innerText||i.placeholder||i.getAttribute('aria-label')||'').startsWith(${txt(label)})); if(!i) return 0; i.focus(); i.value=${txt(v)}; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); return 1})()`), 'manca il campo "' + label + '"'); await W(60); };
  const val = label => js(`(()=>{const i=[...document.querySelectorAll('#layer input,#layer select')].find(i=>(i.closest('label')?.innerText||'').startsWith(${txt(label)})); return i&&i.value})()`);
  const has = (t, w = 'body') => js(`document.querySelector('${w}').innerText.includes(${txt(t)})`);
  const db = () => js(`JSON.parse(localStorage.getItem('frigo-v1'))`);
  const title = () => js(`(document.querySelector('.foglio h1')||{}).innerText||''`);
  const key = async (k, code, mod = 0) => { for (const t of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type: t, key: k, code: k, windowsVirtualKeyCode: code, modifiers: mod }); await W(40); };
  // Controlli di impaginazione validi per ogni schermata.
  const look = async what => {
    const bad = await js(`(()=>{const o=[],V=innerWidth,H=innerHeight,m=document.querySelector('main'),l=document.querySelector('#layer'),box=e=>e.getBoundingClientRect(),n=e=>(e.className||e.tagName)+' "'+(e.innerText||'').slice(0,24)+'"';
      if(document.documentElement.scrollWidth>V) o.push('la pagina scorre in orizzontale');
      if(m.scrollWidth>m.clientWidth) o.push('main scorre in orizzontale di '+(m.scrollWidth-m.clientWidth));
      if(l.firstChild&&l.scrollWidth>l.clientWidth) o.push('la finestra scorre in orizzontale');
      document.querySelectorAll('nav button').forEach(b=>{const r=box(b); if(r.top<-1||r.left<-1||r.bottom>H+1||r.right>V+1) o.push('fuori schermo: '+n(b)); if(b.scrollWidth>b.clientWidth+1) o.push('testo tagliato: '+n(b))});
      const R=l.firstChild?l:m;
      R.querySelectorAll('button,input,select,.t,.data,.nome,h1,h2,p').forEach(e=>{const r=box(e); if(!r.width||!r.height) return; if(r.right>V+1||r.left<-1) o.push('esce di lato: '+n(e)); if(/BUTTON|INPUT|SELECT/.test(e.tagName)&&r.height<44) o.push('troppo basso ('+Math.round(r.height)+'): '+n(e))});
      R.querySelectorAll('.btn,h1,h2').forEach(e=>{if(e.scrollWidth>e.clientWidth+2) o.push('testo tagliato: '+n(e))});
      R.querySelectorAll('.testa h1').forEach(e=>{const g=document.createRange(); g.selectNodeContents(e); const righe=new Set([...g.getClientRects()].map(r=>Math.round(r.top))).size; if(righe>2) o.push('titolo su '+righe+' righe: '+n(e))});
      R.querySelectorAll('.righe li,.testa,.fila,.scheda,.cosa,.cartellino').forEach(p=>{const k=[...p.children].filter(x=>box(x).width); k.forEach((a,i)=>k.slice(i+1).forEach(b=>{const x=box(a),y=box(b); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>2&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2&&!/data/.test(b.className)) o.push('sovrapposti: '+n(a)+' e '+n(b))}))});
      return [...new Set(o)].slice(0,6)})()`);
    ok(!bad.length, what + ': ' + bad.join('; '));
    if (out) { await W(260); fs.writeFileSync(path.join(out, name + '-' + what + '.png'), Buffer.from((await c('Page.captureScreenshot')).data, 'base64')); }
  };
  const day = await (async () => { await open(HOME); return js(`[-3,0,1,2,5,12,40].reduce((o,n)=>(o[n]=${TODAY}(n),o),{})`); })();
  const item = (id, nm, food, d, more) => ({ id, name: nm, brand: '', img: '', food, place: 'frigo', qty: 1, exp: day[d], est: false, added: day[0], code: '', ...more });
  const base = (items, more) => ({ items, shop: [], log: [], seen: {}, catalog: {}, snooze: Date.now() + 9e6, sync: null, ...more });
  const FULL = () => base([item('a', 'Latte intero', 'latte', 2, { brand: 'Granarolo', qty: 2 }), item('b', 'Uova fresche', 'uova', 2, { qty: 99 }), item('c', 'Zucchine', 'zucchine', 1), item('d', 'Merluzzo', 'pesce', 40, { place: 'freezer' }), item('e', 'Pancarré', 'pane', 5, { brand: 'Mulino Bianco', place: 'dispensa' }),
    item('f', 'Preparato artigianale con verdure di stagione, legumi e spezie del Mediterraneo bio', 'verdura', 12, { brand: 'Azienda Agricola Fratelli Bianchi e Figli di Montepulciano' }), item('g', 'Supercalifragilistichespiralidosobuonissimo', 'tipo-del-futuro', 12), item('h', 'Mozzarella', 'mozzarella', -3), item('i', 'Croccantini per gatti', 'animali', -3, { place: 'dispensa' })],
  { shop: [{ id: 's1', name: 'Latte intero Granarolo', done: false }, { id: 's2', name: 'Preparato artigianale con verdure di stagione e legumi del Mediterraneo', done: false }, { id: 's3', name: 'Supercalifragilistichespiralidosobuonissimo', done: true }], log: [['uova', 'c'], ['uova', 'c'], ['tipo-del-futuro', 'b'], ['insalata', 'b']].map((x, n) => ({ id: 'l' + n, name: x[0], food: x[1] && x[0], type: x[1], date: day[0] })) });

  const flows = {
    async schermate() {
      await start(FULL()); await look('frigo');
      await until(`document.querySelectorAll('main .foto').length>=3`, 'foto sui ripiani'); await look('frigo-foto');
      ok(await js(`[...document.querySelectorAll('.cosa')].find(b=>b.innerText.includes('Supercali')).querySelector('svg')`) !== null, 'tipo sconosciuto senza disegno');
      for (const f of ['Freezer', 'Dispensa', 'Frigo', 'Tutto']) { await tap(f, '.scelta'); await look('ripiano-' + f); }
      for (const v of ['Ricette', 'Spesa', 'Sprechi']) { await tap(v, 'nav'); await look(v.toLowerCase()); }
      await start(base([])); for (const v of ['Frigo', 'Ricette', 'Spesa', 'Sprechi']) { await tap(v, 'nav'); await look('vuoto-' + v.toLowerCase()); }
    },
    async scheda() {
      await start(FULL()); await tap('Preparato', '.ripiano'); await look('scheda'); ok(await js(`document.querySelector('.foglio').getAttribute('aria-label').startsWith('Preparato')||document.querySelector('.foglio').hasAttribute('aria-modal')`), 'finestra senza ruolo');
      await tap('Chiudi'); await tap('Supercali', '.ripiano'); await tap('Modifica'); await look('modulo-tipo-ignoto'); await tap('Salva'); ok((await db()).items.find(i => i.id === 'g').food === 'tipo-del-futuro', 'il tipo ignoto va conservato');
      await tap('Croccantini', '.ripiano'); ok(!(await has('mangiar')) && await has('controlla la confezione'), 'consiglio sbagliato per ciò che non è cibo'); await tap('Chiudi');
      await tap('2' && '×2Latte', '.ripiano'); await tap('Consumato'); ok((await db()).items.find(i => i.id === 'a').qty === 1, 'consumato non toglie un pezzo'); await tap('Annulla', '#toast'); ok((await db()).items.find(i => i.id === 'a').qty === 2, 'annulla non ripristina');
      await tap('Mozzarella', '.ripiano'); await tap('Buttato'); ok(!(await db()).items.some(i => i.id === 'h'), 'buttato non toglie'); ok((await db()).log.pop().type === 'b', 'spreco non contato');
      await tap('Zucchine', '.ripiano'); await tap('Alla spesa'); await tap('Alla spesa'); ok((await db()).shop.filter(s => s.name === 'Zucchine').length === 1, 'spesa doppia'); await tap('Chiudi');
      // Dopo una modifica si resta sul ripiano.
      await tap('Freezer', '.scelta'); await tap('Merluzzo', '.ripiano'); await tap('Modifica'); ok(await val('Nome') === 'Merluzzo', 'modulo vuoto'); await type('Quantità', '3'); await tap('Salva');
      ok(await js(`document.querySelector('.scelta [aria-pressed=true]').innerText`) === 'Freezer', 'ripiano perso'); ok((await db()).items.find(i => i.id === 'd').qty === 3, 'modifica persa');
      await tap('×3Merluzzo', '.ripiano'); await tap('Modifica'); await tap('Frigo', '#layer .scelta'); await tap('Salva'); ok(await js(`document.querySelector('.scelta [aria-pressed=true]').innerText`) === 'Tutto', 'prodotto spostato ma non visibile');
    },
    async aggiungi() {
      await start(base([])); st.searches = []; await tap('Aggiungi senza codice'); await look('aggiungi'); await tap('Cerca'); ok(await has('Scrivi il nome o il numero'), 'campo vuoto accettato');
      await type('Nome o codice', 'Caffè Oro'); await tap('Cerca'); ok(await title() === 'Metti via il prodotto', 'la ricerca per nome non apre il modulo');
      ok(await val('Tipo di cibo') === 'caffe', 'tipo non riconosciuto'); ok(await js(`document.querySelector('#layer .scelta [aria-pressed=true]').innerText`) === 'Dispensa', 'posto sbagliato'); ok(await val('Scadenza') > day[40], 'scadenza troppo vicina');
      await until(`document.querySelector('.cornice .foto')`, 'foto cercata per nome'); await type('Marca', 'Lavazza'); await until(`(document.querySelector('.cornice img')||{}).src==='${IMG}oro.jpg'`, 'foto di nome e marca'); await look('modulo');
      await tap('Cambia foto'); await until(`document.querySelectorAll('.foto-scelte img').length>=5`, 'scelta delle foto'); await W(150); await look('scelta-foto');
      await js(`[...document.querySelectorAll('.foto-scelte button')].find(b=>b.querySelector('img')&&b.querySelector('img').src.includes('rosso')).click()`); await until(`document.querySelector('.cornice img').src.includes('rosso')`, 'foto scelta');
      if (phone) { await js(`document.querySelector('#layer').scrollTop=9999`); await W(60); ok(await js(`(()=>{const r=[...document.querySelectorAll('.modulo .btn')].find(b=>b.innerText==='Aggiungi').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()`), 'Aggiungi non resta in vista'); await look('modulo-in-fondo'); }
      await tap('Aggiungi', '.modulo'); let d = await db(); ok(d.items[0]?.img === IMG + 'rosso.jpg' && d.items[0].food === 'caffe', 'foto o tipo non salvati'); await until(`document.querySelector('main .foto')`, 'foto sul ripiano');
      await tap('Caffè', '.ripiano'); ok(await has('Foto: Open Food Facts'), 'manca il credito'); await tap('Modifica'); await tap('Cambia foto'); await until(`document.querySelectorAll('.foto-scelte button').length>=5`, 'scelte in modifica'); await tap('Solo disegno'); await tap('Salva');
      d = await db(); ok(d.items[0].nofoto && !d.items[0].img, 'solo disegno non salvato'); await W(200); ok(!(await js(`document.querySelector('main .foto')`)), 'la foto rifiutata torna');
      await tap('Aggiungi senza codice'); await tap('Mele e pere'); await until(`(document.querySelector('.cornice img')||{src:''}).src.includes('wikimedia')`, 'foto curata'); await type('Nome', ''); await tap('Aggiungi', '.modulo'); ok(await has('Scrivi il nome del prodotto'), 'nome vuoto accettato'); await type('Nome', 'Mele'); await tap('Aggiungi', '.modulo'); ok((await db()).items.length === 2, 'mele non aggiunte');
      // La foto trovata da sola segue il nome: se lo si corregge, cambia anche lei.
      ok((await db()).items[1].img === '', 'foto automatica salvata nel prodotto'); await tap('Mele', '.ripiano'); await tap('Modifica'); await type('Nome', 'Pane'); await until(`(document.querySelector('.cornice img')||{src:''}).src.includes('Korb')`, 'la foto non segue il nome corretto'); await tap('Annulla');
      await tap('Aggiungi senza codice'); await tap('Avanzi'); await type('Nome', 'Lasagne di ieri'); ok(await val('Tipo di cibo') === 'avanzi', 'il tipo scelto a mano va rispettato'); await tap('+1 giorno'); const e = await val('Scadenza'); await type('Nome', 'Lasagne'); ok(await val('Scadenza') === e, 'data scelta a mano persa'); await tap('Annulla');
      await tap('Aggiungi senza codice'); await type('Nome o codice', 'Piselli surgelati'); await tap('Cerca'); ok(await js(`document.querySelector('#layer .scelta [aria-pressed=true]').innerText`) === 'Freezer', 'surgelati non in freezer'); await tap('Annulla');
      await open(HOME); ok((await db()).items.length === 2 && await js(`document.querySelectorAll('.cosa').length`) === 2, 'dati persi dopo il riavvio');
    },
    async codice() {
      await start(base([])); const code = async n => { await tap('Aggiungi senza codice'); await type('Nome o codice', n); await tap('Cerca'); };
      await code('8076800195058'); ok(await has('Il codice non torna'), 'codice sbagliato accettato'); await tap('Chiudi');
      await code('8076 8001 95057'); await until(`(document.querySelector('.foglio h1')||{}).innerText==='Metti via il prodotto'`, 'prodotto trovato'); ok(await val('Nome') === 'Spaghetti n.5' && await val('Marca') === 'Barilla' && await val('Tipo') === 'pasta', 'dati del codice'); await until(`document.querySelector('.cornice .foto')`, 'foto dal codice'); await tap('Aggiungi', '.modulo');
      ok((await db()).catalog['8076800195057'].img === IMG + 'spa.jpg', 'codice non imparato');
      await code('3600542525701'); await until(`document.querySelector('.modulo')`); ok(await val('Tipo') === 'igiene', 'archivio igiene'); await tap('Aggiungi', '.modulo'); const k = (await db()).catalog['3600542525701']; ok(k.food === 'altro' && k.cat === 'igiene', 'catalogo non leggibile dalla 3.0');
      await code('3600542525701'); ok(await val('Tipo') === 'igiene', 'codice già visto'); await tap('Annulla');
      await code('4006381333931'); await until(`document.querySelector('.modulo')`); ok(await js(`document.querySelector('#layer .scelta [aria-pressed=true]').innerText`) === 'Freezer', 'surgelato dal codice'); await tap('Annulla');
      await code('96385074'); await until(`document.querySelector('.modulo')`); ok(await has('non è nell\'archivio'), 'codice sconosciuto'); await type('Nome', 'Farina 00'); ok(await val('Tipo') === 'farina', 'tipo dal nome scritto'); await tap('Annulla');
      await code('2112345004563'); ok(await has('etichetta del banco'), 'etichetta del negozio'); await tap('Annulla');
      st.offline = true; await code('5901234123457'); await until(`document.body.innerText.includes('Internet non risponde')`, 'avviso senza rete'); await type('Nome', 'Zuppa della casa'); await until(`document.querySelector('.foto-riga').innerText.includes('per ora resta il disegno')`, 'foto senza rete'); await look('modulo-senza-rete'); await tap('Aggiungi', '.modulo'); ok(!Object.keys((await db()).photos).some(x => x.startsWith('zuppa')), 'rete assente ricordata come "non trovata"'); st.offline = false;
    },
    async avvisi() {
      await start({ ...FULL(), snooze: 0 }, '', true); await until(`document.querySelector('.avviso')`, 'pop-up'); await W(200); await look('avviso');
      await js(`[...document.querySelectorAll('.avviso .scheda .btn')].find(b=>!/Consumato|Buttato/.test(b.innerText)).click()`); await W(80); await look('ricetta-da-avviso'); ok(await js(`window.onBack()`), 'indietro'); ok(await js(`!!document.querySelector('.avviso')`), 'indietro non torna all\'avviso');
      const n = (await db()).items.length; await js(`document.querySelector('.avviso .scheda .btn.pieno').click()`); await W(60); ok((await db()).items.length === n - 1 && await js(`!!document.querySelector('.avviso')`), 'azione nell\'avviso'); await key('Escape', 27); ok(await js(`!!document.querySelector('.avviso')`), 'Esc non deve far sparire gli avvisi');
      await tap('Ricordamelo'); ok((await db()).snooze > Date.now(), 'rimando'); await js(`(()=>{const d=JSON.parse(localStorage.getItem('frigo-v1'));d.snooze=0;localStorage.setItem('frigo-v1',JSON.stringify(d))})()`); await open(HOME); await W(2100); await tap('Ho visto'); ok(!(await js(`document.querySelector('.avviso')`)), 'avviso non chiuso'); await open(HOME); await W(2100); ok(!(await js(`document.querySelector('.avviso')`)), 'avviso ripetuto');
    },
    async ricette() {
      await start(FULL()); await tap('Ricette', 'nav'); await js(`document.querySelector('.ricetta').click()`); await W(80); ok(await has('Hai già', '#layer'), 'ingredienti in casa'); await until(`document.querySelector('.hai .foto')`, 'foto degli ingredienti'); await look('ricetta'); await tap('Chiudi');
      await js(`[...document.querySelectorAll('.ricetta')].find(b=>b.innerText.includes('Serve:')).click()`); await W(60); const n = (await db()).shop.length; await tap('Metti in lista'); ok((await db()).shop.length > n, 'ingredienti mancanti non in lista'); await tap('Chiudi');
    },
    async spesa() {
      await start(FULL()); await tap('Spesa', 'nav'); await until(`document.querySelector('.righe .foto')`, 'foto nella spesa', 9000); await type('Cosa manca', 'Detersivo piatti'); await tap('Aggiungi', '.foglietto'); ok((await db()).shop.some(s => s.name === 'Detersivo piatti'), 'spesa non aggiunta');
      await js(`[...document.querySelectorAll('.righe li')].find(l=>l.innerText.includes('Detersivo')).querySelector('.btn').click()`); await W(60); await look('spesa-comprato'); await tap('Togli i comprati'); ok(!(await db()).shop.some(s => s.done), 'comprati non tolti');
    },
    async collega() {
      await start(FULL()); await tap('Collega dispositivi'); await look('collega'); ok(await has('Versione 3.'), 'versione'); await tap('Incolla il link'); await look('incolla'); await type('https', 'https://esempio.it'); await tap('Collega', '#layer'); ok(await has('Il link non è completo'), 'link sbagliato accettato'); await tap('Indietro');
      await tap('Condividi questo frigo'); await until(`document.querySelector('.qr svg')`, 'QR'); await look('qr'); await tap('Fatto'); await tap('Dispositivi', 'main'); await until(`document.querySelectorAll('.righe li').length===2`, 'elenco'); await look('dispositivi');
      const sent = await js(`JSON.stringify(JSON.parse(localStorage.getItem('frigo-v1')).sync.recs)`); ok(!sent.includes('"photos"') && !/"img":"https:\/\/images[^"]*(latte|pan)\.jpg/.test(sent), 'foto trovate da sole finite nella sincronizzazione');
      const btn = `[...document.querySelectorAll('.righe .rosso')][0]`; await js(btn + '.click()'); await W(50); await js(btn + '.click()'); await W(200); ok(!(await db()).sync && (await db()).items.length === 9, 'scollegare perde i dati');
      await start(base([]), '#unisci=' + 'a'.repeat(24) + '.' + 'b'.repeat(43)); ok(await title() === 'Collega questo dispositivo' && await js('location.hash') === '', 'link di invito'); await look('unisci'); await tap('Collega', '#layer'); await until(`!!JSON.parse(localStorage.getItem('frigo-v1')).sync`, 'collegamento');
    },
    async tastiera() {
      await start(FULL()); await js(`[...document.querySelectorAll('main button')].find(b=>b.innerText==='Aggiungi senza codice').focus()`); await key('Enter', 13); await tap('Aggiungi senza codice'); ok(await js(`document.querySelector('#layer').contains(document.activeElement)`), 'il fuoco non entra nella finestra');
      for (let i = 0; i < 26; i++) await key('Tab', 9); ok(await js(`document.querySelector('#layer').contains(document.activeElement)`), 'Tab esce dalla finestra'); await key('Tab', 9, 8); ok(await js(`document.querySelector('#layer').contains(document.activeElement)`), 'Maiusc+Tab esce dalla finestra');
      await key('Escape', 27); ok(await js(`!document.querySelector('.foglio')&&document.activeElement!==document.body`), 'Esc non chiude o perde il fuoco');
    },
    async android() {
      // Il ponte dell'app Android, con le risposte che arrivano da window.onLookup.
      const { identifier } = await c('Page.addScriptToEvaluateOnNewDocument', { source: `window.asked=[];window.Android={load:()=>localStorage.getItem('frigo-v1')||'',save:t=>{localStorage.setItem('frigo-v1',t);return true},setAlerts:()=>0,scanBarcode:()=>setTimeout(()=>window.onBarcode('8076800195057'),20),scanDate:()=>setTimeout(()=>window.onDateText('SCAD 15/03/2031'),20),
        lookup:u=>{asked.push(u);setTimeout(()=>window.onLookup(u,200,u.includes('/api/')?${txt(JSON.stringify({ product: CODES[8076800195057] }))}:${txt(JSON.stringify({ hits: HITS }))}),30)}}` });
      await start(FULL()); await tap('Scansiona', 'nav'); await until(`document.querySelector('.modulo')`, 'scansione nativa'); ok(await val('Nome') === 'Spaghetti n.5', 'risposta del ponte'); await tap('Leggi la data'); await W(80); ok(await val('Scadenza') === '2031-03-15', 'data letta'); await look('android-modulo'); await tap('Aggiungi', '.modulo'); await until(`document.querySelectorAll('main .foto').length>=3`, 'foto con il ponte'); ok(await js(`asked.every(u=>/^https:/.test(u))&&asked.length>=2`), 'ricerche dal ponte');
      await c('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    },
    async senzaRete() {
      if (name !== '390') return;
      await start(base([item('m', 'Mele', 'mele', 5)])); await js(`navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready)`); await W(400); await open(HOME); await until(`document.querySelector('main .foto')`, 'foto con service worker'); await until(`caches.open('frigo-foto').then(c=>c.keys()).then(k=>k.length>0)`, 'foto in memoria');
      ok(await js(`caches.keys().then(async k=>{const c=await caches.open(k.find(x=>x!=='frigo-foto'));return !!(await c.match('js/foto.js',{ignoreSearch:true}))})`), 'foto.js non in memoria');
    }
  };
  for (const [f, go] of Object.entries(flows)) { st.offline = false; try { await go(); } catch (e) { fails.push(f + ' interrotto: ' + e.message.split('\n')[0]); } if (st.errors.length) fails.push(f + ' errori: ' + st.errors.splice(0).slice(0, 2).join(' | ')); }
  await send('Target.disposeBrowserContext', { browserContextId });
  return { name, passed, fails };
}
const t0 = Date.now(); let bad = 1;
try {
  await W(300); const res = await Promise.all(SIZES.map(run)); bad = 0;
  for (const r of res) { console.log((r.fails.length ? '✖ ' : '✔ ') + r.name + ': ' + r.passed + ' controlli superati' + (r.fails.length ? ', ' + r.fails.length + ' falliti' : '')); r.fails.forEach(f => console.log('    - ' + f)); bad += r.fails.length; }
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' secondi');
} finally { await Promise.race([send('Browser.close').catch(() => 0), W(1500)]); server.kill(); browser.kill(); await W(300); try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* cartella temporanea ancora in uso */ } }
process.exit(bad ? 1 : 0);
