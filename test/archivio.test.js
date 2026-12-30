// Prova lo schema e la migrazione su un PostgreSQL locale e temporaneo: non tocca mai l'archivio vero.
// Le chiamate passano da sync.js, lo stesso codice delle app 3.0 e 3.1.
const test = require('node:test'), a = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), run = require('node:child_process').execFileSync;
const S = require('../app/js/sync.js');
const sql = f => fs.readFileSync(path.join(__dirname, '../supabase', f), 'utf8').replace(/\r\n/g, '\n'); // su Windows Git può cambiare gli a capo
const SCHEMA = sql('schema.sql'), MIGRA = sql('migrazioni/r15-limite-creazione.sql'), INDIETRO = sql('migrazioni/r15-torna-indietro.sql');
const PER_RETE = 20, IGNOTI = 100, TETTO = 2000;

let port, count = 0;
const dir = path.join(os.tmpdir(), 'frigo-pg-' + process.pid), dati = path.join(dir, 'dati'), pools = [];
// I programmi si avviano da un collegamento corto: su Windows un percorso oltre 260 caratteri non parte.
const programmi = path.join(dir, 'pg'), prog = (nome, args) => run(path.join(programmi, 'bin', nome), args, { stdio: 'ignore' });
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const pg = require('pg');
const pool = db => { const p = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: db, max: 20 }); pools.push(p); return p; };

test.before(async () => {
  const pacchetti = path.join(__dirname, '../node_modules/@embedded-postgres');
  if (!fs.existsSync(pacchetti)) throw new Error('Manca il PostgreSQL di prova: esegui prima npm install');
  fs.mkdirSync(dir); fs.symlinkSync(path.join(pacchetti, fs.readdirSync(pacchetti)[0], 'native'), programmi, 'junction');
  port = await freePort();
  prog('initdb', ['-D', dati, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync']);
  prog('pg_ctl', ['-D', dati, '-w', '-l', path.join(dir, 'log.txt'), '-o', '-p ' + port + ' -c listen_addresses=127.0.0.1 -c fsync=off', 'start']);
  const p = pool('postgres');
  await p.query('create role anon nologin; create role authenticated nologin;');
  await p.query('create database vecchio'); await pool('vecchio').query(SCHEMA); await pools.pop().end();
});
test.after(async () => {
  await Promise.all(pools.map(p => p.end()));
  if (fs.existsSync(dati)) prog('pg_ctl', ['-D', dati, '-w', '-m', 'fast', 'stop']);
  if (fs.existsSync(programmi)) fs.unlinkSync(programmi); // prima il collegamento, poi la cartella
  fs.rmSync(dir, { recursive: true, force: true });
});

// Un archivio nuovo per ogni prova, com'è oggi in produzione, più la migrazione. Con { migra: false } solo lo schema di oggi.
async function archivio(o) {
  const name = 'prova' + (++count); await pools[0].query('create database ' + name + ' template vecchio');
  const p = pool(name); if (!o || o.migra !== false) await p.query(MIGRA);
  // Come PostgREST: ruolo anon, intestazioni in request.headers, un errore SQL diventa uno stato HTTP.
  const da = (ip, altre) => async (fn, body) => {
    const c = await p.connect(), keys = Object.keys(body);
    try {
      await c.query('begin; set local role anon');
      await c.query("select set_config('request.headers', $1, true)", [JSON.stringify(Object.assign(ip ? { 'cf-connecting-ip': ip } : {}, altre))]);
      const r = await c.query('select public.' + fn + '(' + keys.map((k, i) => k + ' => $' + (i + 1)).join(', ') + ') as r', keys.map(k => typeof body[k] === 'object' ? JSON.stringify(body[k]) : body[k]));
      await c.query('commit'); return r.rows[0].r;
    } catch (e) {
      await c.query('rollback'); const m = /^PT(\d{3})$/.exec(e.code);
      throw Object.assign(new Error('rete ' + (m ? m[1] : 400) + ' ' + e.message), { codice: e.code });
    } finally { c.release(); }
  };
  const uno = async (q, v) => Object.values((await p.query(q, v)).rows[0])[0];
  return { p, da, uno, frighi: () => uno('select count(*)::int from frigo.casa') };
}
const crea = async (call, n) => { const l = []; for (let i = 0; i < n; i++) l.push(await S.create(call, 'Tablet')); return l; };
const dev = sync => ({ items: [], shop: [], log: [], seen: {}, catalog: {}, sync: sync || null });
const giro = (d, call) => S.round(() => d, call, Date.now);
const TROPPI = /rete 429/;
const invecchia = (x, giorni) => x.p.query("update frigo.casa set creata = creata - $1 * interval '1 day'; ".replace('$1', giorni) + "update frigo.dispositivo set visto = visto - " + giorni + " * interval '1 day'");

test('senza migrazione un solo indirizzo blocca tutti (R15)', async () => {
  const x = await archivio({ migra: false }); await crea(x.da('203.0.113.1'), 200);
  await a.rejects(S.create(x.da('198.51.100.7'), 'Vittima'), /limite raggiunto/);
});

test('un indirizzo crea al massimo 20 frighi al giorno, gli altri non se ne accorgono', async () => {
  const x = await archivio(), male = x.da('203.0.113.1'); await crea(male, PER_RETE);
  await a.rejects(S.create(male, 'Tablet'), TROPPI); // un errore HTTP: le app 3.0 e 3.1 prendono per buona ogni risposta 2xx
  await crea(x.da('198.51.100.7'), 1); a.equal(await x.frighi(), PER_RETE + 1);
});
test('chi ha raggiunto il limite continua a usare il suo frigo', async () => {
  const x = await archivio(), call = x.da('203.0.113.1'), l = await crea(call, PER_RETE), T = dev(l[0]), A = dev();
  await a.rejects(S.create(call, 'Tablet'), TROPPI);
  T.items.push({ id: 'latte', name: 'Latte', qty: 1 }); await giro(T, call);
  A.sync = (await S.join(call, S.parseInvite((await S.invite(call, T.sync, 'https://esempio.it/')).url), 'Telefono')).link;
  await giro(A, call); a.equal(A.items[0].name, 'Latte');
});
test('dopo un giorno si può di nuovo, anche se nel frattempo si è insistito', async () => {
  const x = await archivio(), call = x.da('203.0.113.1'); await crea(call, PER_RETE);
  await x.p.query("update frigo.creazioni set inizio = inizio - interval '23 hours'"); await a.rejects(S.create(call, 'Tablet'), TROPPI);
  await x.p.query("update frigo.creazioni set inizio = inizio - interval '61 minutes'"); await crea(call, PER_RETE);
  await a.rejects(S.create(call, 'Tablet'), TROPPI);
});
test('il limite non si aggira inventando x-forwarded-for', async () => {
  const x = await archivio();
  for (let i = 0; i < PER_RETE; i++) await S.create(x.da('203.0.113.1', { 'x-forwarded-for': '10.0.0.' + i }), 'Tablet');
  await a.rejects(S.create(x.da('203.0.113.1', { 'x-forwarded-for': '10.9.9.9' }), 'Tablet'), TROPPI);
});
test('con IPv6 conta la rete, non il singolo indirizzo', async () => {
  const x = await archivio();
  for (let i = 0; i < PER_RETE; i++) await S.create(x.da('2001:db8:1:' + i.toString(16) + '::1'), 'Tablet');
  await a.rejects(S.create(x.da('2001:db8:1:ffff::9'), 'Tablet'), TROPPI); await crea(x.da('2001:db8:2::1'), 1);
});
test('senza indirizzo, o con uno illeggibile, si crea lo stesso entro un limite comune', async () => {
  const x = await archivio(); await crea(x.da(null), IGNOTI - 1); await crea(x.da('non-un-indirizzo'), 1);
  await a.rejects(S.create(x.da(null), 'Tablet'), TROPPI); await crea(x.da('198.51.100.7'), 1);
  a.equal(await x.uno("select n from frigo.creazioni where chi = 'ignoto'"), IGNOTI);
});
test('gli indirizzi non si conservano in chiaro e spariscono dopo un giorno', async () => {
  const x = await archivio(); await crea(x.da('203.0.113.1'), 1);
  a.doesNotMatch(await x.uno('select string_agg(c::text, \' \') from frigo.creazioni c'), /203\.0\.113/);
  await x.p.query("update frigo.creazioni set inizio = inizio - interval '25 hours'"); await crea(x.da('198.51.100.7'), 1);
  a.equal(await x.uno('select count(*)::int from frigo.creazioni'), 1);
});

test('un frigo mai usato sparisce dopo due giorni; il dispositivo si scollega e tiene i prodotti', async () => {
  const x = await archivio(), d = dev((await crea(x.da('203.0.113.1'), 1))[0]);
  await invecchia(x, 3); await crea(x.da('198.51.100.7'), 1); a.equal(await x.frighi(), 1);
  d.items.push({ id: 'latte', name: 'Latte', qty: 1 });
  a.ok((await giro(d, x.da('203.0.113.1'))).revoked); a.equal(d.items.length, 1);
});
test('la pulizia non tocca i frighi usati, condivisi, recenti o con un invito aperto', async () => {
  const x = await archivio(), call = x.da('203.0.113.1'), web = 'https://esempio.it/';
  const usato = dev((await crea(call, 1))[0]); usato.items.push({ id: 'a', name: 'Mele', qty: 1 }); await giro(usato, call);
  const condiviso = (await crea(call, 1))[0]; await S.join(call, S.parseInvite((await S.invite(call, condiviso, web)).url), 'Telefono');
  await x.p.query('delete from frigo.invito'); // l'invito usato non deve bastare a salvarlo
  const acceso = (await crea(call, 1))[0], invito = (await crea(call, 1))[0];
  await invecchia(x, 400);
  await giro(dev(acceso), call); await S.invite(call, invito, web);
  const nuovo = (await crea(call, 1))[0]; await crea(x.da('198.51.100.7'), 1);
  for (const [nome, l] of Object.entries({ usato: usato.sync, condiviso, acceso, invito, nuovo })) a.ok((await call('frigo_dispositivi', { p_token: l.token })).elenco, nome);
  a.equal(await x.uno('select count(*)::int from frigo.record'), 1);
});
test('un frigo di un giorno, vuoto e spento, resta', async () => {
  const x = await archivio(), l = (await crea(x.da('203.0.113.1'), 1))[0]; await invecchia(x, 1); await crea(x.da('198.51.100.7'), 1);
  a.ok((await x.da(null)('frigo_dispositivi', { p_token: l.token })).elenco);
});
test('al tetto si rifiuta, ma i frighi abbandonati liberano il posto da soli', async () => {
  const x = await archivio(), call = x.da('203.0.113.1');
  await x.p.query('insert into frigo.casa (rev) select 1 from generate_series(1, ' + (TETTO - 1) + ')'); await crea(call, 1);
  await a.rejects(S.create(call, 'Tablet'), /limite raggiunto/); await invecchia(x, 3); await crea(call, 1); a.equal(await x.frighi(), TETTO);
});

test('richieste contemporanee: il limite regge e nessuna resta bloccata', async () => {
  const x = await archivio(), stesso = await Promise.allSettled(Array.from({ length: 60 }, () => S.create(x.da('203.0.113.1'), 'Tablet')));
  a.equal(stesso.filter(r => r.status === 'fulfilled').length, PER_RETE);
  stesso.filter(r => r.status === 'rejected').forEach(r => a.match(r.reason.message, TROPPI));
  // Righe scadute da rinnovare e frighi da pulire, tutti insieme e più volte.
  for (let g = 0; g < 5; g++) {
    await Promise.all(Array.from({ length: 60 }, (_, i) => S.create(x.da('198.51.100.' + i), 'Tablet')));
    await invecchia(x, 3); await x.p.query("update frigo.creazioni set inizio = inizio - interval '2 days'");
  }
});
test('dall\'esterno tabella e funzione interna non si raggiungono', async () => {
  const x = await archivio(), prova = q => a.rejects((async () => { const c = await x.p.connect(); try { await c.query('begin; set local role anon'); await c.query(q); } finally { await c.query('rollback'); c.release(); } })(), /permission denied/, q);
  await prova('select * from frigo.creazioni'); await prova('select frigo.rete()');
  a.equal(await x.uno("select relrowsecurity from pg_class where oid = 'frigo.creazioni'::regclass"), true);
});

const FUNZIONI = "select string_agg(oid::regprocedure || ' ' || proacl::text || md5(prosrc), ' ' order by proname) from pg_proc where pronamespace in ('public'::regnamespace, 'frigo'::regnamespace)";
const PERMESSI = "select proacl::text from pg_proc where proname = 'frigo_crea'";
test('la migrazione conserva dati e permessi e si può ripetere', async () => {
  const x = await archivio({ migra: false }), call = x.da('203.0.113.1'), d = dev((await crea(call, 1))[0]); d.items.push({ id: 'a', name: 'Mele', qty: 3 }); await giro(d, call);
  const prima = await x.uno(PERMESSI); await x.p.query(MIGRA); await crea(call, 2); await x.p.query(MIGRA);
  a.equal(await x.uno(PERMESSI), prima); a.equal(await x.uno('select sum(n)::int from frigo.creazioni'), 2);
  const copia = dev(Object.assign({}, d.sync, { rev: 0, recs: {} })); await giro(copia, call); a.equal(copia.items[0].qty, 3);
});
test('tornare indietro riporta esattamente allo schema di prima e tiene i frighi', async () => {
  const x = await archivio({ migra: false }), prima = await x.uno(FUNZIONI), call = x.da('203.0.113.1'), l = (await crea(call, 1))[0];
  await x.p.query(MIGRA); a.notEqual(await x.uno(FUNZIONI), prima); await crea(call, 1); await x.p.query(INDIETRO);
  a.equal(await x.uno(FUNZIONI), prima); a.equal(await x.uno("select to_regclass('frigo.creazioni')::text"), null);
  a.equal(await x.frighi(), 2); a.ok((await call('frigo_dispositivi', { p_token: l.token })).elenco); await crea(call, 25);
});
