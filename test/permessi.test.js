// Permessi e funzioni della 4.0 su un PostgreSQL locale e temporaneo: non tocca mai l'archivio vero.
const { describe, test, before, after } = require('node:test'), a = require('node:assert'), { randomUUID: uuid } = require('node:crypto');
const S = require('../app/js/sync.js'), { avvia, sql } = require('./pg-locale.js');
const fs = require('node:fs'), path = require('node:path');
const MIGRAZIONI = fs.readdirSync(path.join(__dirname, '../supabase/migrations')).filter(f => f.endsWith('.sql')).sort();
const FUNZIONI_31 = ['frigo_crea', 'frigo_dispositivi', 'frigo_entra', 'frigo_invita', 'frigo_scollega', 'frigo_sync'];

// Ciò che in Supabase c'è già. "gestore" sta per il ruolo postgres di Supabase, che non è amministratore del server.
// I permessi predefiniti sono i più larghi che Supabase abbia mai dato: le migrazioni devono toglierli da sole.
const SUPABASE = `
  create schema auth authorization supabase_auth_admin;
  set role supabase_auth_admin;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::json->>'sub', '')::uuid $$;
  grant usage on schema auth to gestore, anon, authenticated, service_role; grant all on auth.users to gestore; revoke all on function auth.uid() from public;
  grant execute on function auth.uid() to gestore, anon, authenticated, service_role;
  set role gestore;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

let db, radice, count = 0;
before(async () => {
  db = await avvia(); radice = db.pool('postgres');
  await radice.query('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_auth_admin nologin; create role gestore nologin createrole bypassrls;');
  await radice.query('create database modello owner gestore'); const m = db.pool('modello'), c = await m.connect();
  await c.query(SUPABASE);
  await c.query(sql('schema.sql')); await c.query(sql('migrazioni/r15-limite-creazione.sql'));
  for (const f of MIGRAZIONI) await c.query(sql('migrations/' + f));
  c.release(); await db.chiudi(m);
});
after(() => db?.ferma());

/** Un archivio nuovo. persona() crea un account confermato; come(id) parla come PostgREST: ruolo, identità, una transazione. */
async function archivio() {
  const nome = 'prova' + (++count); await radice.query('create database ' + nome + ' template modello');
  const p = db.pool(nome);
  const righe = async (q, v) => (await p.query(q, v)).rows, uno = async (q, v) => Object.values((await righe(q, v))[0])[0];
  const come = (id, ruolo) => {
    const query = async (q, v) => {
      const c = await p.connect();
      try {
        await c.query('begin'); await c.query('set local role ' + (ruolo || (id ? 'authenticated' : 'anon')));
        await c.query("select set_config('request.jwt.claims', $1, true)", [id ? JSON.stringify({ sub: id, role: 'authenticated' }) : '']);
        const r = await c.query(q, v); await c.query('commit'); return r;
      } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
    };
    return { id, query, rpc: async (fn, ...v) => (await query('select public.' + fn + '(' + v.map((_, i) => '$' + (i + 1)).join(', ') + ') as r', v)).rows[0].r };
  };
  const persona = async (chi, x) => {
    const id = uuid();
    await p.query('insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, $4)', [id, chi + '@example.com', { nome: chi }, x?.confermata === false ? null : new Date()]);
    return come(id);
  };
  const frigoDi = u => uno('select frigorifero from public.membro where utente = $1', [u.id]);
  return { nome, p, righe, uno, come, persona, frigoDi, visitatore: come(null) };
}
const NEGATO = { code: '42501' }; // sia permesso mancante sia riga rifiutata dalle regole
const ART = { nome: 'Latte', marca: 'Granarolo', descrizione: '', categoria: 'latte', formato: '1 l', quantita: 1, posto: 'frigo', scadenza: '2027-01-05', stimata: false };
const inserisci = (tabella, x) => { const k = Object.keys(x); return ['insert into public.' + tabella + ' (' + k.join(', ') + ') values (' + k.map((_, i) => '$' + (i + 1)).join(', ') + ')', Object.values(x)]; };
const metti = async (u, x) => { const id = uuid(); await u.query(...inserisci('articolo', { id, ...ART, ...x })); return id; };

const PAPPA = { icona: 'miele', posto: 'dispensa', giorni: 365 }, chiaveMia = () => 'mia' + Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
const categoria = async (u, nome, x) => { const chiave = chiaveMia(); await u.query(...inserisci('categoria', { chiave, nome, ...PAPPA, ...x })); return chiave; };

/** Anna ha il frigo, Bruno ci sta dentro, Dario c'è stato, Carla non c'entra. Senza passare dalle funzioni. */
async function casa() {
  const x = await archivio(), anna = await x.persona('Anna'), bruno = await x.persona('Bruno'), carla = await x.persona('Carla'), dario = await x.persona('Dario'), f = await x.frigoDi(anna);
  const vuoto = await x.frigoDi(bruno);
  await x.p.query("update public.membro set frigorifero = $1, ruolo = 'membro', dal = now() where utente = $2", [f, bruno.id]);
  await x.p.query('delete from public.frigorifero where id = $1', [vuoto]);
  return { ...x, anna, bruno, carla, dario, f };
}

// Ogni prova ha il suo archivio, quindi possono andare insieme.
describe('4.0', { concurrency: 6 }, () => {
// ---------------------------------------------------------------- Tabelle e permessi

// si: riesce · zero: nessuna riga · no: rifiutato. Colonne: proprietario, membro, estraneo (e chi non è più membro). Il visitatore: sempre no.
const PERMESSI = {
  profilo:     { leggi: ['si', 'si', 'zero'], inserisci: ['no', 'no', 'no'], modifica: ['si', 'zero', 'zero'], elimina: ['no', 'no', 'no'], colonna: 'nome' },
  frigorifero: { leggi: ['si', 'si', 'zero'], inserisci: ['no', 'no', 'no'], modifica: ['si', 'zero', 'zero'], elimina: ['no', 'no', 'no'], colonna: 'nome' },
  membro:      { leggi: ['si', 'si', 'zero'], inserisci: ['no', 'no', 'no'], modifica: ['no', 'no', 'no'],     elimina: ['no', 'no', 'no'], colonna: 'ruolo' },
  articolo:    { leggi: ['si', 'si', 'zero'], inserisci: ['si', 'si', 'no'], modifica: ['si', 'si', 'zero'],   elimina: ['si', 'si', 'zero'], colonna: 'nome' },
  spesa:       { leggi: ['si', 'si', 'zero'], inserisci: ['si', 'si', 'no'], modifica: ['si', 'si', 'zero'],   elimina: ['si', 'si', 'zero'], colonna: 'nome' },
  movimento:   { leggi: ['si', 'si', 'zero'], inserisci: ['no', 'no', 'no'], modifica: ['no', 'no', 'no'],     elimina: ['no', 'no', 'no'], colonna: 'esito' },
  categoria:   { leggi: ['si', 'si', 'zero'], inserisci: ['si', 'si', 'no'], modifica: ['si', 'si', 'zero'],   elimina: ['no', 'no', 'no'], colonna: 'nome' },
  catalogo:    { leggi: ['si', 'si', 'si'],   inserisci: ['no', 'no', 'no'], modifica: ['no', 'no', 'no'],     elimina: ['no', 'no', 'no'], colonna: 'nome' }
};
test("l'elenco dei permessi comprende tutte le tabelle, tutte con le regole accese", async () => {
  const x = await archivio();
  const t = await x.righe("select n.nspname as s, c.relname as t, c.relrowsecurity as r from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'privato') and c.relkind in ('r', 'p', 'v', 'm', 'f') order by 2");
  a.deepEqual(t.filter(r => r.s === 'public').map(r => r.t), Object.keys(PERMESSI).sort());
  a.deepEqual(t.filter(r => !r.r), []);
});
for (const [tabella, attesi] of Object.entries(PERMESSI)) test('permessi: ' + tabella, async () => {
  const x = await casa(), articolo = await metti(x.anna);
  const spesa = uuid(), movimento = uuid();
  await x.anna.query(...inserisci('spesa', { id: spesa, nome: 'Pane' }));
  await x.p.query(...inserisci('movimento', { id: movimento, frigorifero: x.f, esito: 'consumato', quantita: 1, quando: '2026-12-30', articolo: '{}' }));
  await x.p.query(...inserisci('catalogo', { codice: '8076800195057', trovato: true, nome: 'Spaghetti', fonte: 'openfoodfacts' }));
  const mia = await categoria(x.anna, 'Pappa reale');
  const chiave = { categoria: ['chiave', mia], profilo: ['utente', x.anna.id], frigorifero: ['id', x.f], membro: ['utente', x.bruno.id], articolo: ['id', articolo], spesa: ['id', spesa], movimento: ['id', movimento], catalogo: ['codice', '8076800195057'] }[tabella];
  const nuova = () => ({
    profilo: { utente: uuid(), nome: 'X' }, frigorifero: { id: uuid(), nome: 'X' }, membro: { utente: x.dario.id, frigorifero: x.f, ruolo: 'proprietario' },
    articolo: { id: uuid(), frigorifero: x.f, ...ART }, spesa: { id: uuid(), frigorifero: x.f, nome: 'Uova' },
    movimento: { id: uuid(), frigorifero: x.f, esito: 'buttato', quantita: 1, quando: '2026-12-30', articolo: '{}' }, catalogo: { codice: '96385074', trovato: false }, categoria: { frigorifero: x.f, ...PAPPA, chiave: chiaveMia(), nome: uuid() }
  })[tabella];
  const dove = ' where ' + chiave[0] + ' = $1', comandi = {
    leggi: () => ['select * from public.' + tabella + dove, [chiave[1]]], inserisci: () => inserisci(tabella, nuova()),
    modifica: () => ['update public.' + tabella + ' set ' + attesi.colonna + ' = ' + attesi.colonna + dove, [chiave[1]]], elimina: () => ['delete from public.' + tabella + dove, [chiave[1]]]
  };
  const chi = { proprietario: [x.anna, 0], membro: [x.bruno, 1], estraneo: [x.carla, 2], 'ex membro': [x.dario, 2], visitatore: [x.visitatore, null] };
  // Dario è stato membro e ha perso il posto: vale come estraneo da subito.
  const suo = await x.frigoDi(x.dario);
  await x.p.query("update public.membro set frigorifero = $1, ruolo = 'membro' where utente = $2", [x.f, x.dario.id]);
  a.equal((await x.dario.query('select * from public.articolo')).rowCount, 1);
  await x.p.query("update public.membro set frigorifero = $1, ruolo = 'proprietario' where utente = $2", [suo, x.dario.id]);
  for (const azione of ['leggi', 'inserisci', 'modifica', 'elimina']) for (const [nome, [u, i]] of Object.entries(chi)) {
    const atteso = i === null ? 'no' : attesi[azione][i], dice = nome + ', ' + azione;
    if (atteso === 'no') { await a.rejects(u.query(...comandi[azione]()), NEGATO, dice); continue; }
    a.equal((await u.query(...comandi[azione]())).rowCount, atteso === 'si' ? 1 : 0, dice);
    if (azione === 'elimina' && atteso === 'si') await x.p.query(...inserisci(tabella, { ...nuova(), id: chiave[1] })); // rimessa per il prossimo
  }
});
test('leggendo senza filtri ognuno vede solo il suo frigo', async () => {
  const x = await casa(); await metti(x.anna); await metti(x.bruno); await metti(x.carla, { nome: 'Segreto' });
  a.deepEqual((await x.bruno.query('select nome from public.articolo')).rows, [{ nome: 'Latte' }, { nome: 'Latte' }]);
  a.deepEqual((await x.bruno.query('select nome from public.profilo order by nome')).rows.map(r => r.nome), ['Anna', 'Bruno']);
  a.equal((await x.dario.query('select * from public.articolo')).rowCount, 0);
});
test('nessuno sposta un prodotto in un altro frigo o ne falsifica autore, data e versione', async () => {
  const x = await casa(), id = await metti(x.anna), altrui = await x.frigoDi(x.carla);
  for (const [c, v] of [['frigorifero', altrui], ['creato_da', x.bruno.id], ['creato_il', '2020-01-01'], ['versione', 9], ['id', uuid()]])
    await a.rejects(x.anna.query('update public.articolo set ' + c + ' = $1 where id = $2', [v, id]), NEGATO, c);
  for (const [c, v] of [['creato_da', x.bruno.id], ['creato_il', '2020-01-01'], ['versione', 9]]) await a.rejects(x.anna.query(...inserisci('articolo', { id: uuid(), ...ART, [c]: v })), NEGATO, c);
  await a.rejects(x.anna.query('update public.membro set ruolo = ruolo'), NEGATO);
  a.deepEqual(await x.righe('select creato_da, versione, frigorifero from public.articolo'), [{ creato_da: x.anna.id, versione: 1, frigorifero: x.f }]);
});
test('modifica con versione vecchia: nessuna riga; con quella giusta la versione sale', async () => {
  const x = await casa(), id = await metti(x.anna), q = 'update public.articolo set nome = $1 where id = $2 and versione = $3 returning versione';
  a.equal((await x.bruno.query(q, ['Latte di Bruno', id, 1])).rows[0].versione, 2);
  a.equal((await x.anna.query(q, ['Latte di Anna', id, 1])).rowCount, 0);
  a.equal(await x.uno('select nome from public.articolo'), 'Latte di Bruno');
});
test('due modifiche contemporanee della stessa versione: ne passa una', async () => {
  const x = await casa(), id = await metti(x.anna);
  for (let v = 1; v <= 10; v++) {
    const r = await Promise.all([x.anna, x.bruno].map(u => u.query('update public.articolo set quantita = quantita where id = $1 and versione = $2', [id, v])));
    a.equal(r[0].rowCount + r[1].rowCount, 1);
  }
});
test('limiti dei campi, gli stessi del modulo', async () => {
  const x = await casa(), va = x.anna, LUNGO = n => '🍎'.repeat(n);
  for (const [campo, si, no] of [['nome', LUNGO(120), LUNGO(121)], ['nome', 'a', ''], ['nome', 'a', '   '], ['nome', 'a', 'a\nb'], ['marca', LUNGO(80), LUNGO(81)], ['descrizione', LUNGO(160), LUNGO(161)], ['formato', LUNGO(40), LUNGO(41)],
    ['quantita', 1, 0], ['quantita', 99, 100], ['scadenza', '2000-01-01', '1999-12-31'], ['scadenza', '2100-12-31', '2101-01-01'], ['posto', 'freezer', 'cantina'], ['codice', '8076800195057', '12'], ['codice', '96385074', "1' or 1=1"], ['categoria', 'altro', '<b>'], ['icona', 'banane', 'A B']]) {
    await metti(va, { [campo]: si }); await a.rejects(metti(va, { [campo]: no }), { code: '23514' }, campo + ' ' + no);
  }
  await a.rejects(va.query(...inserisci('spesa', { id: uuid(), nome: LUNGO(81) })), { code: '23514' });
  for (const n of ['', LUNGO(41)]) await a.rejects(va.query('update public.profilo set nome = $1', [n]), { code: '23514' });
});
test('al massimo 1000 prodotti e 300 voci di spesa per frigo, anche con richieste contemporanee', async () => {
  const x = await casa(), PIENO = { code: 'PT409' };
  const tanti = (u, n) => u.query("insert into public.articolo (id, nome, categoria, quantita, posto, scadenza, stimata) select gen_random_uuid(), 'P', 'altro', 1, 'frigo', '2027-01-01', false from generate_series(1, $1::int)", [n]);
  await tanti(x.anna, 990); await a.rejects(tanti(x.anna, 11), PIENO);
  const r = await Promise.allSettled([x.anna, x.bruno, x.anna, x.bruno].map(u => tanti(u, 5)));
  a.equal(r.filter(y => y.status === 'fulfilled').length, 2); r.filter(y => y.status === 'rejected').forEach(y => a.equal(y.reason.code, 'PT409'));
  a.equal(await x.uno('select count(*)::int from public.articolo'), 1000); await metti(x.carla);
  const voci = n => x.anna.query("insert into public.spesa (id, nome) select gen_random_uuid(), 'V' from generate_series(1, $1::int)", [n]);
  await voci(300); await a.rejects(voci(1), PIENO);
});
test('lo schema privato non si raggiunge da fuori', async () => {
  const x = await casa();
  for (const u of [x.anna, x.visitatore]) for (const q of ['select * from privato.invito', 'select * from privato.richieste', 'select privato.mio_frigorifero()']) await a.rejects(u.query(q), NEGATO, q);
});
test('il conto delle richieste lo tiene solo il server, un minuto e una persona alla volta', async () => {
  const x = await casa(), server = x.come(null, 'service_role');
  const conta = async (u, n) => (await server.query('select public.conta_richiesta($1, 30) as r from generate_series(1, $2::int)', [u.id, n])).rows.map(r => r.r);
  await x.p.query("insert into privato.richieste values ($1, now() - interval '2 hours', 50)", [x.anna.id]);
  // Trentuno richieste in una transazione: lo stesso istante, quindi lo stesso minuto.
  const esiti = await conta(x.anna, 31); a.deepEqual([esiti.filter(Boolean).length, esiti[30]], [30, false]);
  a.deepEqual(await conta(x.bruno, 1), [true]);
  a.equal(await x.uno('select count(*)::int from privato.richieste where utente = $1', [x.anna.id]), 1, 'i conti vecchi si tolgono');
  for (const u of [x.anna, x.visitatore]) await a.rejects(u.rpc('conta_richiesta', x.anna.id, 30), NEGATO);
});
test('la 3.1 continua a funzionare accanto alla 4.0', async () => {
  const x = await archivio(), v = x.visitatore;
  const call = async (fn, b) => { const k = Object.keys(b); return (await v.query('select public.' + fn + '(' + k.map((c, i) => c + ' => $' + (i + 1)).join(', ') + ') as r', k.map(c => typeof b[c] === 'object' ? JSON.stringify(b[c]) : b[c]))).rows[0].r; };
  const dev = l => ({ items: [], shop: [], log: [], seen: {}, catalog: {}, sync: l || null }), giro = d => S.round(() => d, call, Date.now);
  const T = dev(await S.create(call, 'Tablet')), A = dev(); T.items.push({ id: 'latte', name: 'Latte', qty: 1 }); await giro(T);
  A.sync = (await S.join(call, S.parseInvite((await S.invite(call, T.sync, 'https://esempio.it/')).url), 'Telefono')).link; await giro(A);
  a.equal(A.items[0].name, 'Latte');
  const elenco = (await call('frigo_dispositivi', { p_token: T.sync.token })).elenco; a.equal(elenco.length, 2);
  await call('frigo_scollega', { p_token: T.sync.token, p_id: elenco.find(d => !d.io).id }); a.ok((await giro(A)).revoked);
});

// ---------------------------------------------------------------- Funzioni

const entra = async (chiInvita, chi, porta = true) => chi.rpc('accetta_invito', (await chiInvita.rpc('crea_invito')).codice, porta);
const nomi = async u => (await u.query('select nome from public.articolo order by nome')).rows.map(r => r.nome);

test('funzioni raggiungibili: solo quelle previste, sempre con percorso di ricerca vuoto', async () => {
  const x = await archivio(), puo = r => x.righe("select proname as f from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege($1, oid, 'execute') order by 1", [r]).then(l => l.map(y => y.f));
  a.deepEqual(await puo('anon'), FUNZIONI_31);
  a.deepEqual(await puo('authenticated'), ['accetta_invito', 'annulla_esito', 'anteprima_invito', 'copia_31', 'crea_invito', 'elimina_categoria', 'esci_dal_frigorifero', 'miei_dati', 'registra_esito', 'rimuovi_membro', 'sprechi']);
  a.deepEqual(await x.righe("select oid::regprocedure::text as f from pg_proc where pronamespace in ('public'::regnamespace, 'privato'::regnamespace) and prosecdef and not coalesce(proconfig::text like '%search_path=%', false)"), []);
});
test("la conferma dell'email crea profilo e frigo; prima non c'è niente", async () => {
  const x = await archivio(), u = await x.persona('Anna', { confermata: false });
  a.equal(await x.uno('select count(*)::int from public.membro'), 0); await a.rejects(u.rpc('crea_invito'), { code: 'PT403' });
  await a.rejects(metti(u), { code: /23502|42501/ });
  await x.p.query('update auth.users set email_confirmed_at = now()');
  a.deepEqual((await u.query('select nome from public.frigorifero')).rows, [{ nome: 'Il mio frigo' }]);
  a.deepEqual((await u.query('select nome from public.profilo')).rows, [{ nome: 'Anna' }]);
  await x.p.query("update auth.users set email_confirmed_at = now(), email = 'nuova@example.com'"); // cambio email: niente doppioni
  a.equal(await x.uno('select count(*)::int from public.frigorifero'), 1);
});
test("un nome strano non blocca l'iscrizione", async () => {
  const x = await archivio();
  for (const n of [undefined, '', '   ', 'x'.repeat(500), 'a\nb', { a: 1 }, 7]) { const u = await x.persona('p' + Math.random()); await x.p.query('delete from auth.users where id = $1', [u.id]);
    await x.p.query('insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now())', [u.id, uuid() + '@example.com', { nome: n }]);
    a.equal((await u.query('select nome from public.profilo')).rowCount, 1, JSON.stringify(n)); }
  const s = uuid(); await x.p.query("insert into auth.users (id, email, email_confirmed_at) values ($1, 'senza@example.com', now())", [s]); a.ok(await x.frigoDi({ id: s }));
});

test('invito: solo il proprietario, codice lungo, si conserva solo la sua impronta', async () => {
  const x = await casa(), i = await x.anna.rpc('crea_invito'); a.match(i.codice, /^[0-9a-f]{64}$/);
  a.ok(Math.abs(new Date(i.scade) - Date.now() - 864e5) < 6e4); await a.rejects(x.bruno.rpc('crea_invito'), { code: 'PT403' });
  a.doesNotMatch(JSON.stringify(await x.righe('select * from privato.invito')), new RegExp(i.codice));
  for (let n = 0; n < 15; n++) await x.anna.rpc('crea_invito'); a.equal(await x.uno('select count(*)::int from privato.invito'), 10);
});
test('restano i 10 inviti ancora buoni più recenti: quelli usati non contano e si tengono fino a scadenza', async () => {
  const x = await casa(), crea = async () => (await x.anna.rpc('crea_invito')).codice, vale = async c => (await x.carla.rpc('anteprima_invito', c)).esito;
  const usa = () => x.p.query('update privato.invito set usato_il = now() where impronta = (select impronta from privato.invito where usato_il is null order by creato_il desc limit 1)');
  const primo = await crea(); for (let n = 0; n < 12; n++) { await crea(); await usa(); }
  for (let n = 0; n < 9; n++) await crea(); a.equal(await vale(primo), 'ok'); a.equal(await x.uno('select count(*)::int from privato.invito where usato_il is not null'), 12);
  await crea(); a.equal(await vale(primo), 'scaduto'); a.equal(await x.uno('select count(*)::int from privato.invito where usato_il is null'), 10);
});
test('anteprima: mostra di chi è il frigo e se si possono portare i prodotti', async () => {
  const x = await casa(), { codice } = await x.anna.rpc('crea_invito'); await metti(x.carla); await metti(x.carla);
  a.deepEqual(await x.carla.rpc('anteprima_invito', codice), { esito: 'ok', frigorifero: 'Il mio frigo', proprietario: 'Anna', miei_prodotti: 2, porto_via: true });
  a.equal((await x.bruno.rpc('anteprima_invito', codice)).esito, 'gia_membro');
  for (const c of ['x', '', null, codice.slice(1)]) a.deepEqual(await x.carla.rpc('anteprima_invito', c), { esito: 'scaduto' });
  await a.rejects(x.visitatore.rpc('anteprima_invito', codice), NEGATO);
});
test('un invito vale una volta e 24 ore', async () => {
  const x = await casa(), { codice } = await x.anna.rpc('crea_invito');
  a.equal((await x.bruno.rpc('accetta_invito', codice, true)).esito, 'gia_membro'); // non lo consuma
  a.equal((await x.carla.rpc('accetta_invito', codice, true)).esito, 'ok'); a.equal((await x.dario.rpc('accetta_invito', codice, true)).esito, 'scaduto');
  const altro = (await x.anna.rpc('crea_invito')).codice; await x.p.query("update privato.invito set scade = now() - interval '1 second'");
  a.equal((await x.dario.rpc('accetta_invito', altro, true)).esito, 'scaduto');
});
test('chi riapre un invito che ha già usato sa di essere dentro; se poi esce, non vale più', async () => {
  const x = await casa(), { codice } = await x.anna.rpc('crea_invito'); await x.carla.rpc('accetta_invito', codice, true);
  for (const r of [await x.carla.rpc('anteprima_invito', codice), await x.carla.rpc('accetta_invito', codice, true)]) a.equal(r.esito, 'gia_membro');
  await x.carla.rpc('esci_dal_frigorifero'); a.deepEqual(await x.carla.rpc('anteprima_invito', codice), { esito: 'scaduto' });
});
test('due ingressi contemporanei con lo stesso invito: uno solo', async () => {
  for (let giro = 0; giro < 5; giro++) {
    const x = await casa(), { codice } = await x.anna.rpc('crea_invito');
    a.deepEqual((await Promise.all([x.carla, x.dario].map(u => u.rpc('accetta_invito', codice, true)))).map(r => r.esito).sort(), ['ok', 'scaduto']);
  }
});
test('al massimo 10 persone, anche se arrivano insieme', async () => {
  const x = await casa(); for (let i = 3; i <= 9; i++) a.equal((await entra(x.anna, await x.persona('P' + i))).esito, 'ok');
  const due = await Promise.all([x.anna.rpc('crea_invito'), x.anna.rpc('crea_invito')]), r = await Promise.all([x.carla.rpc('accetta_invito', due[0].codice, true), x.dario.rpc('accetta_invito', due[1].codice, true)]);
  a.deepEqual(r.map(y => y.esito).sort(), ['ok', 'pieno']); a.equal(await x.uno('select count(*)::int from public.membro where frigorifero = $1', [x.f]), 10);
});
test('chi entra porta tutto: prodotti, spesa e movimenti', async () => {
  const x = await casa(), vecchio = await x.frigoDi(x.carla), id = await metti(x.carla, { nome: 'Uova', quantita: 6 }); await metti(x.anna);
  await x.carla.query(...inserisci('spesa', { id: uuid(), nome: 'Pane' })); await x.carla.rpc('registra_esito', uuid(), id, 'consumato', 1);
  a.equal((await entra(x.anna, x.carla)).esito, 'ok'); a.deepEqual(await nomi(x.bruno), ['Latte', 'Uova']);
  a.equal((await x.bruno.query('select * from public.spesa')).rowCount, 1); a.equal((await x.bruno.query('select * from public.movimento')).rowCount, 1);
  a.equal(await x.uno('select count(*)::int from public.frigorifero where id = $1', [vecchio]), 0);
});
test('chi entra senza portare: il vecchio frigo sparisce. Se manca la scelta, si porta tutto', async () => {
  const x = await casa(); await metti(x.carla, { nome: 'Uova' }); await metti(x.dario, { nome: 'Pere' });
  await entra(x.anna, x.carla, false); a.deepEqual(await nomi(x.anna), []); a.equal(await x.uno("select count(*)::int from public.articolo where nome = 'Uova'"), 0);
  await entra(x.anna, x.dario, null); a.deepEqual(await nomi(x.anna), ['Pere']);
});
test('chi lascia un frigo con altre persone non porta via i loro prodotti', async () => {
  const x = await casa(); await metti(x.anna); // Anna, proprietaria, passa da Carla e lascia Bruno
  const r = await x.anna.rpc('anteprima_invito', (await x.carla.rpc('crea_invito')).codice); a.equal(r.porto_via, false);
  for (const porta of [true, false]) { const y = await casa(); await metti(y.anna); a.equal((await entra(y.carla, y.anna, porta)).esito, 'ok');
    a.deepEqual(await nomi(y.bruno), ['Latte']); a.deepEqual(await nomi(y.anna), []); a.equal(await y.uno('select ruolo from public.membro where utente = $1', [y.bruno.id]), 'proprietario'); }
});
test('se i prodotti insieme superano il tetto non cambia niente', async () => {
  const x = await casa(), tanti = (u, n) => u.query("insert into public.articolo (id, nome, categoria, quantita, posto, scadenza, stimata) select gen_random_uuid(), 'P', 'altro', 1, 'frigo', '2027-01-01', false from generate_series(1, $1::int)", [n]);
  await tanti(x.anna, 600); await tanti(x.carla, 401); const { codice } = await x.anna.rpc('crea_invito');
  a.equal((await x.carla.rpc('accetta_invito', codice, true)).esito, 'troppi_prodotti'); a.equal((await nomi(x.carla)).length, 401);
  a.equal((await x.carla.rpc('accetta_invito', codice, false)).esito, 'ok');
});

test('esce il proprietario: il ruolo passa a chi è dentro da più tempo e i suoi inviti non valgono più', async () => {
  const x = await casa(); await entra(x.anna, x.carla); await entra(x.anna, x.dario); await metti(x.anna); const { codice } = await x.anna.rpc('crea_invito');
  a.equal((await x.anna.rpc('esci_dal_frigorifero')).esito, 'ok');
  a.deepEqual((await x.righe("select utente from public.membro where frigorifero = $1 and ruolo = 'proprietario'", [x.f])).map(r => r.utente), [x.bruno.id]);
  a.deepEqual(await nomi(x.anna), []); a.deepEqual(await nomi(x.bruno), ['Latte']); a.notEqual(await x.frigoDi(x.anna), x.f);
  a.equal((await (await x.persona('Elia')).rpc('accetta_invito', codice, true)).esito, 'scaduto');
});
test('da soli non si esce: i prodotti non spariscono per sbaglio', async () => {
  const x = await casa(); await metti(x.carla); a.equal((await x.carla.rpc('esci_dal_frigorifero')).esito, 'solo'); a.deepEqual(await nomi(x.carla), ['Latte']);
  await metti(x.anna); const r = await Promise.all([x.anna, x.bruno].map(u => u.rpc('esci_dal_frigorifero'))); // insieme: uno resta
  a.deepEqual(r.map(y => y.esito).sort(), ['ok', 'solo']); a.equal(await x.uno('select count(*)::int from public.articolo where frigorifero = $1', [x.f]), 1);
});
test('rimuovere: solo il proprietario, non sé stesso; chi è tolto non legge più nulla e riceve un frigo vuoto', async () => {
  const x = await casa(); await entra(x.anna, x.dario); await metti(x.bruno);
  for (const [chi, u] of [[x.bruno, x.dario], [x.bruno, x.anna], [x.anna, x.anna]]) await a.rejects(chi.rpc('rimuovi_membro', u.id), { code: 'PT403' });
  await x.anna.rpc('rimuovi_membro', x.bruno.id); a.deepEqual(await nomi(x.bruno), []); a.deepEqual(await nomi(x.anna), ['Latte']);
  a.equal((await x.bruno.query('select * from public.profilo')).rowCount, 1); await metti(x.bruno, { nome: 'Mio' }); a.deepEqual(await nomi(x.anna), ['Latte']);
});
test('rimuovere: gli inviti di quel frigo non ancora usati non valgono più, gli altri sì', async () => {
  const x = await casa(), codice = async u => (await u.rpc('crea_invito')).codice, vale = async (u, c) => (await u.rpc('anteprima_invito', c)).esito;
  const usato = await codice(x.anna); await x.dario.rpc('accetta_invito', usato, true);
  const due = [await codice(x.anna), await codice(x.anna)], diCarla = await codice(x.carla);
  // Un tentativo che non rimuove nessuno non tocca gli inviti.
  await x.anna.rpc('rimuovi_membro', uuid()); await a.rejects(x.bruno.rpc('rimuovi_membro', x.dario.id), { code: 'PT403' }); a.equal(await vale(x.carla, due[0]), 'ok');
  await x.anna.rpc('rimuovi_membro', x.bruno.id);
  for (const c of due) { a.equal(await vale(x.bruno, c), 'scaduto'); a.equal((await x.bruno.rpc('accetta_invito', c, true)).esito, 'scaduto'); }
  a.notEqual(await x.frigoDi(x.bruno), x.f); a.equal(await vale(x.dario, usato), 'gia_membro'); a.equal(await vale(x.bruno, diCarla), 'ok');
  a.equal((await x.bruno.rpc('accetta_invito', await codice(x.anna), true)).esito, 'ok'); a.equal(await x.frigoDi(x.bruno), x.f);
});
test('rimuovere chi non c\'è (più): stessa risposta che stia altrove o non esista; solo chi è proprietario la riceve', async () => {
  const x = await casa();
  for (const id of [x.carla.id, x.dario.id, uuid()]) a.deepEqual(await x.anna.rpc('rimuovi_membro', id), { esito: 'non_c_e' });
  a.equal((await x.anna.query('select * from public.membro')).rowCount, 2); a.equal((await x.carla.query('select * from public.membro')).rowCount, 1);
  for (const [chi, id] of [[x.bruno, uuid()], [x.anna, null]]) await a.rejects(chi.rpc('rimuovi_membro', id), { code: 'PT403', message: 'non_permesso' });
  // Anna esce: ha un frigo nuovo, da sola, di cui è proprietaria. Bruno non è più nel suo.
  await x.anna.rpc('esci_dal_frigorifero'); a.deepEqual(await x.anna.rpc('rimuovi_membro', x.bruno.id), { esito: 'non_c_e' }); a.equal(await x.frigoDi(x.bruno), x.f);
});
test('account eliminato: nel frigo condiviso i suoi prodotti restano, da solo sparisce tutto', async () => {
  const x = await casa(); const id = await metti(x.bruno); await x.bruno.rpc('registra_esito', uuid(), await metti(x.bruno), 'buttato', 1); await metti(x.carla);
  const via = u => x.p.query('delete from auth.users where id = $1', [u.id]); await via(x.bruno);
  a.deepEqual((await x.anna.query('select id, creato_da from public.articolo')).rows, [{ id, creato_da: null }]); a.equal((await x.anna.query('select * from public.movimento')).rowCount, 1);
  const fc = await x.frigoDi(x.carla); await via(x.carla); a.equal(await x.uno('select count(*)::int from public.articolo where frigorifero = $1', [fc]), 0); a.equal(await x.uno('select count(*)::int from public.frigorifero where id = $1', [fc]), 0);
  await via(x.anna); a.equal(await x.uno('select count(*)::int from public.articolo'), 0); a.equal(await x.uno('select count(*)::int from public.frigorifero'), 1); // resta quello di Dario
});

test('consumare: scala la quantità, poi toglie il prodotto', async () => {
  const x = await casa(), id = await metti(x.anna, { quantita: 3 }), dai = (q, e) => x.bruno.rpc('registra_esito', uuid(), id, e || 'consumato', q);
  a.deepEqual(await dai(1), { rimasti: 2, registrati: 1 }); for (const q of [0, -1, null]) await a.rejects(dai(q), { code: 'PT400' }); await a.rejects(dai(1, 'regalato'), { code: 'PT400' });
  a.deepEqual(await dai(50, 'buttato'), { rimasti: 0, registrati: 2 }); a.deepEqual(await nomi(x.anna), []); a.deepEqual(await dai(1), { rimasti: 0, registrati: 0 });
  a.deepEqual(await x.righe('select esito, quantita, creato_da from public.movimento order by quantita'), [{ esito: 'consumato', quantita: 1, creato_da: x.bruno.id }, { esito: 'buttato', quantita: 2, creato_da: x.bruno.id }]);
});
test("in due consumano insieme l'ultima unità: un solo movimento", async () => {
  const x = await casa();
  for (let i = 0; i < 10; i++) {
    const id = await metti(x.anna), r = await Promise.all([x.anna, x.bruno].map(u => u.rpc('registra_esito', uuid(), id, 'consumato', 1)));
    a.deepEqual(r.map(y => y.registrati).sort(), [0, 1]); a.deepEqual(r.map(y => y.rimasti), [0, 0]); a.equal(await x.uno('select count(*)::int from public.movimento'), i + 1);
  }
});
test('la stessa richiesta ripetuta conta una volta, anche se arriva insieme', async () => {
  const x = await casa(), id = await metti(x.anna, { quantita: 5 }), m = uuid(), r = await Promise.all([1, 2, 3].map(() => x.anna.rpc('registra_esito', m, id, 'consumato', 2)));
  a.deepEqual(r, Array(3).fill({ rimasti: 3, registrati: 2 })); a.equal(await x.uno('select count(*)::int from public.movimento'), 1);
  const u = await metti(x.anna), k = uuid(); await x.anna.rpc('registra_esito', k, u, 'consumato', 1); a.deepEqual(await x.anna.rpc('registra_esito', k, u, 'consumato', 1), { rimasti: 0, registrati: 1 });
});
test('annullare rimette il prodotto com\'era, anche se era finito', async () => {
  const x = await casa(), id = await metti(x.anna, { nome: 'Uova', quantita: 3, posto: 'dispensa', scadenza: '2027-02-28', codice: '96385074', icona: 'uova' }), foto = () => x.righe('select id, nome, quantita, posto, scadenza::text, codice, icona, creato_da, creato_il from public.articolo');
  const prima = await foto(), m = [uuid(), uuid()]; await x.bruno.rpc('registra_esito', m[0], id, 'consumato', 1); await x.bruno.rpc('registra_esito', m[1], id, 'buttato', 2);
  a.equal((await x.anna.rpc('annulla_esito', m[0])).articolo.quantita, 1); a.equal((await x.anna.rpc('annulla_esito', m[1])).articolo.quantita, 3);
  a.deepEqual(await foto(), prima); a.equal(await x.uno('select count(*)::int from public.movimento'), 0);
  a.deepEqual(await x.anna.rpc('annulla_esito', m[1]), { articolo: null }); a.deepEqual(await foto(), prima); // due volte non aggiunge
});
test('annullare insieme due movimenti dello stesso prodotto finito', async () => {
  const x = await casa(), id = await metti(x.anna, { quantita: 4 }), m = [uuid(), uuid()]; for (const k of m) await x.anna.rpc('registra_esito', k, id, 'consumato', 2);
  await Promise.all([x.anna.rpc('annulla_esito', m[0]), x.bruno.rpc('annulla_esito', m[1])]); a.equal(await x.uno('select quantita from public.articolo'), 4);
});
test('annullare tiene le modifiche fatte nel frattempo e regge autore eliminato e versione vecchia', async () => {
  const x = await casa(), id = await metti(x.bruno, { quantita: 2 }), m = uuid(); await x.anna.rpc('registra_esito', m, id, 'consumato', 1);
  await x.anna.query("update public.articolo set nome = 'Latte aperto' where id = $1", [id]); a.equal((await x.anna.rpc('annulla_esito', m)).articolo.nome, 'Latte aperto');
  const v = await x.uno('select versione from public.articolo'), k = uuid(); await x.anna.rpc('registra_esito', k, id, 'consumato', 2); await x.p.query('delete from auth.users where id = $1', [x.bruno.id]);
  const r = (await x.anna.rpc('annulla_esito', k)).articolo; a.equal(r.creato_da, null); a.ok(r.versione > v);
});
test('restano gli ultimi 5000 movimenti: un account non può riempire il database', async () => {
  const x = await casa(), id = await metti(x.anna), m = uuid();
  await x.p.query("insert into public.movimento (id, frigorifero, esito, quantita, quando, articolo) select gen_random_uuid(), $1, 'consumato', 1, date '2020-01-01' + n / 10, '{}' from generate_series(1, 5000) n", [x.f]);
  await x.anna.rpc('registra_esito', m, id, 'consumato', 1); a.equal(await x.uno('select count(*)::int from public.movimento'), 5000);
  a.equal(await x.uno('select count(*)::int from public.movimento where id = $1', [m]), 1); a.equal((await x.anna.rpc('annulla_esito', m)).articolo.id, id);
});
test('nessuno consuma o annulla nel frigo degli altri', async () => {
  const x = await casa(), id = await metti(x.anna, { quantita: 2 }), m = uuid(); await x.anna.rpc('registra_esito', m, id, 'consumato', 1);
  a.deepEqual(await x.carla.rpc('registra_esito', uuid(), id, 'buttato', 1), { rimasti: 0, registrati: 0 }); a.deepEqual(await x.carla.rpc('annulla_esito', m), { articolo: null });
  a.deepEqual(await x.righe('select quantita from public.articolo'), [{ quantita: 1 }]); await a.rejects(x.visitatore.rpc('annulla_esito', m), NEGATO);
});
test('dopo aver portato i prodotti in un altro frigo si annulla ancora', async () => {
  const x = await casa(), id = await metti(x.carla), m = uuid(); await x.carla.rpc('registra_esito', m, id, 'consumato', 1); await entra(x.anna, x.carla);
  await x.anna.rpc('annulla_esito', m); a.deepEqual(await nomi(x.bruno), ['Latte']);
});
test('esportazione: i miei dati e quelli del frigo, niente degli altri', async () => {
  const x = await casa(); await metti(x.anna); await metti(x.carla, { nome: 'Segreto' }); const d = await x.anna.rpc('miei_dati');
  a.equal(d.email, 'Anna@example.com'); a.equal(d.nome, 'Anna'); a.equal(d.frigorifero.nome, 'Il mio frigo'); a.equal(d.articoli.length, 1); a.deepEqual([d.spesa, d.movimenti], [[], []]); a.doesNotMatch(JSON.stringify(d), /Segreto|Carla|Bruno@/);
});
// ---------------------------------------------------------------- Categorie proprie e sprechi

const delle = async (u, tabella = 'articolo') => (await u.query('select nome, categoria from public.' + tabella + ' order by nome')).rows.map(r => r.nome + ': ' + r.categoria);
test('categorie proprie: nomi unici nel frigo, limiti dei campi, al massimo 200', async () => {
  const x = await casa(); await categoria(x.anna, 'Pappa'); await categoria(x.carla, 'pappa');
  await a.rejects(categoria(x.bruno, 'pappa'), { code: '23505' });
  for (const [c, si, no] of [['nome', '🍎'.repeat(40), '🍎'.repeat(41)], ['nome', 'a', ''], ['nome', 'b', ' '], ['nome', 'c', 'c\nd'], ['nome', 'd', ' d'], ['chiave', chiaveMia(), 'latte'], ['chiave', chiaveMia(), 'miaabc'], ['icona', 'latte', chiaveMia()], ['icona', 'burro', 'A B'], ['posto', 'freezer', 'cantina'], ['giorni', 1, 0], ['giorni', 3650, 3651]]) {
    await categoria(x.anna, uuid(), { [c]: si }); await a.rejects(categoria(x.anna, uuid(), { [c]: no }), { code: '23514' }, c + ' ' + no);
  }
  const tante = (u, n) => u.query("insert into public.categoria (chiave, nome, icona, posto, giorni) select 'mia' || translate(lpad((n + $2)::text, 12, '0'), '0123456789', 'abcdefghij'), 'C' || (n + $2), 'miele', 'frigo', 1 from generate_series(1, $1::int) n", [n, Math.floor(Math.random() * 1e9)]);
  await tante(x.dario, 200); await a.rejects(tante(x.dario, 1), { code: 'PT409' });
});
test('di una categoria si cambia solo il nome', async () => {
  const x = await casa(), k = await categoria(x.anna, 'Pappa');
  await x.bruno.query("update public.categoria set nome = 'Pappa reale' where chiave = $1", [k]); a.equal(await x.uno('select nome from public.categoria'), 'Pappa reale');
  for (const c of ['chiave', 'icona', 'posto', 'giorni', 'frigorifero', 'creata_il']) await a.rejects(x.anna.query('update public.categoria set ' + c + ' = ' + c), NEGATO, c);
});
test('eliminare una categoria porta ad "altro" prodotti e spesa, solo del proprio frigo', async () => {
  const x = await casa(), k = await categoria(x.anna, 'Pappa'); await categoria(x.carla, 'Pappa', { chiave: k });
  await metti(x.anna, { nome: 'A', categoria: k }); await metti(x.bruno, { nome: 'B', categoria: k }); await metti(x.anna, { nome: 'C' }); await metti(x.carla, { nome: 'D', categoria: k });
  await x.anna.query(...inserisci('spesa', { id: uuid(), nome: 'S', categoria: k }));
  a.deepEqual(await x.carla.rpc('elimina_categoria', chiaveMia()), { prodotti: 0 });
  a.deepEqual(await x.bruno.rpc('elimina_categoria', k), { prodotti: 2 }); a.deepEqual(await x.bruno.rpc('elimina_categoria', k), { prodotti: 0 }); // ripetuta
  a.deepEqual(await delle(x.anna), ['A: altro', 'B: altro', 'C: latte']); a.deepEqual(await delle(x.anna, 'spesa'), ['S: altro']);
  a.deepEqual(await delle(x.carla), ['D: ' + k]); a.equal((await x.carla.query('select * from public.categoria')).rowCount, 1);
  for (const c of ['latte', '', null]) a.deepEqual(await x.anna.rpc('elimina_categoria', c), { prodotti: 0 }); a.deepEqual((await delle(x.anna))[2], 'C: latte');
  await a.rejects(x.visitatore.rpc('elimina_categoria', k), NEGATO);
});
test('chi entra in un altro frigo porta anche le sue categorie', async () => {
  const x = await casa(), k = await categoria(x.carla, 'Pappa reale'); await metti(x.carla, { nome: 'Vasetto', categoria: k });
  a.equal((await entra(x.anna, x.carla)).esito, 'ok'); a.deepEqual(await delle(x.anna), ['Vasetto: ' + k]);
  a.deepEqual((await x.anna.query('select chiave, nome from public.categoria')).rows, [{ chiave: k, nome: 'Pappa reale' }]);
});
test('se la categoria c\'è già con lo stesso nome ne resta una, e i prodotti passano a quella', async () => {
  const x = await casa(), sua = await categoria(x.anna, 'pappa reale'), k = await categoria(x.carla, 'Pappa reale'), altra = await categoria(x.carla, 'Tisane');
  const id = await metti(x.carla, { nome: 'Finito', categoria: k }), m = uuid(); await x.carla.rpc('registra_esito', m, id, 'consumato', 1);
  await metti(x.carla, { nome: 'Vasetto', categoria: k }); await metti(x.carla, { nome: 'Zenzero', categoria: altra }); await x.carla.query(...inserisci('spesa', { id: uuid(), nome: 'Miele', categoria: k }));
  a.equal((await entra(x.anna, x.carla)).esito, 'ok'); a.deepEqual((await x.bruno.query('select nome from public.categoria order by nome')).rows.map(r => r.nome).sort(), ['Tisane', 'pappa reale']);
  await x.anna.rpc('annulla_esito', m);
  a.deepEqual(await delle(x.bruno), ['Finito: ' + sua, 'Vasetto: ' + sua, 'Zenzero: ' + altra]); a.deepEqual(await delle(x.bruno, 'spesa'), ['Miele: ' + sua]);
});
test('stessa chiave ma nome diverso: restano due categorie distinte', async () => {
  const x = await casa(), k = await categoria(x.anna, 'Tisane'); await categoria(x.carla, 'Pappa', { chiave: k }); await metti(x.anna, { nome: 'A', categoria: k }); await metti(x.carla, { nome: 'B', categoria: k });
  a.equal((await entra(x.anna, x.carla)).esito, 'ok');
  const r = (await x.anna.query('select v.nome as p, c.nome as c, c.chiave from public.articolo v join public.categoria c on c.chiave = v.categoria order by 1')).rows;
  a.deepEqual(r.map(y => [y.p, y.c]), [['A', 'Tisane'], ['B', 'Pappa']]); a.match(r[1].chiave, /^mia[a-z]{12}$/);
});
test('se le categorie insieme superano 200 non cambia niente; quelle in comune contano una volta', async () => {
  const x = await casa(), tante = (u, da, n) => u.query("insert into public.categoria (chiave, nome, icona, posto, giorni) select 'mia' || translate(lpad(n::text, 12, '0'), '0123456789', $3), 'C' || n, 'miele', 'frigo', 1 from generate_series($1::int, $2::int) n", [da, da + n - 1, u === x.anna ? 'abcdefghij' : 'klmnopqrst']);
  await tante(x.anna, 1, 150); await tante(x.carla, 101, 101); await metti(x.carla); const { codice } = await x.anna.rpc('crea_invito');
  a.equal((await x.carla.rpc('accetta_invito', codice, true)).esito, 'troppi_prodotti'); a.equal((await x.carla.query('select * from public.categoria')).rowCount, 101); a.deepEqual(await nomi(x.carla), ['Latte']);
  await x.carla.query("select public.elimina_categoria(chiave) from public.categoria where nome = 'C201'");
  a.equal((await x.carla.rpc('accetta_invito', codice, true)).esito, 'ok'); a.equal((await x.anna.query('select * from public.categoria')).rowCount, 200);
});
test("chi ha modificato lo scrive il database; se il suo account sparisce, il prodotto resta", async () => {
  const x = await casa(), id = await metti(x.anna), chi = () => x.uno('select modificato_da from public.articolo');
  a.equal(await chi(), null); await x.bruno.query("update public.articolo set nome = 'X' where id = $1", [id]); a.equal(await chi(), x.bruno.id);
  for (const q of [['update public.articolo set modificato_da = $1', [x.anna.id]], inserisci('articolo', { id: uuid(), ...ART, modificato_da: x.anna.id })]) await a.rejects(x.bruno.query(...q), NEGATO);
  await x.anna.rpc('registra_esito', uuid(), await metti(x.anna, { nome: 'Uova', quantita: 2 }), 'consumato', 1);
  const versioni = () => x.righe('select nome, versione from public.articolo order by nome'), prima = await versioni();
  // Bruno elimina il suo account: la richiesta parte da lui.
  const c = await x.p.connect(); await c.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: x.bruno.id })]); await c.query('delete from auth.users where id = $1', [x.bruno.id]); await c.query("select set_config('request.jwt.claims', '', false)"); c.release();
  a.deepEqual(await x.righe('select nome, modificato_da from public.articolo order by nome'), [{ nome: 'Uova', modificato_da: x.anna.id }, { nome: 'X', modificato_da: null }]);
  a.deepEqual(await versioni(), prima); // togliere il suo nome non è una modifica: nessun conflitto a chi ha la scheda aperta
});
test('il giorno è quello italiano, non quello dell\'orologio del server', async () => {
  // A ogni ora almeno uno di questi due fusi ha una data diversa dall'Italia: è ciò che succede al server, in UTC, dopo la nostra mezzanotte.
  for (const fuso of ['Etc/GMT+12', 'Etc/GMT-14']) {
    const x = await archivio(); await radice.query(`alter database ${x.nome} set timezone to '${fuso}'`);
    const anna = await x.persona('Anna'), f = await x.frigoDi(anna), oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    a.equal(await x.uno('show timezone'), fuso);
    await anna.rpc('registra_esito', uuid(), await metti(anna), 'consumato', 1);
    a.equal(await x.uno('select quando::text from public.movimento'), oggi, fuso);
    await x.p.query(...inserisci('movimento', { id: uuid(), frigorifero: f, esito: 'buttato', quantita: 1, articolo: '{}', quando: new Date(Date.parse(oggi.slice(0, 7) + '-01') - 864e5).toISOString().slice(0, 10) }));
    a.deepEqual((await anna.query('select mese from public.sprechi(1)')).rows, [{ mese: oggi.slice(0, 7) }], fuso);
  }
});
test('sprechi: per mese, esito e categoria, solo del proprio frigo e al massimo 12 mesi', async () => {
  const x = await casa(), k = await categoria(x.anna, 'Pappa'), sprechi = async (u, n) => (await u.query('select mese, esito, categoria, quantita::int from public.sprechi($1) order by 1, 2, 3', [n])).rows;
  const dai = async (u, x2, e, q) => u.rpc('registra_esito', uuid(), await metti(u, { quantita: 9, ...x2 }), e, q);
  await dai(x.anna, {}, 'buttato', 2); await dai(x.bruno, {}, 'buttato', 3); await dai(x.anna, { categoria: k }, 'consumato', 1); await dai(x.carla, {}, 'buttato', 9);
  const mese = await x.uno("select to_char(now() at time zone 'Europe/Rome', 'YYYY-MM')");
  const vecchio = (n, q) => x.p.query("insert into public.movimento (id, frigorifero, esito, quantita, quando, articolo) values (gen_random_uuid(), $1, 'buttato', $3, date_trunc('month', now() at time zone 'Europe/Rome') - make_interval(months => $2), '{\"categoria\":\"uova\"}')", [x.f, n, q]);
  await vecchio(1, 4); await vecchio(11, 5); await vecchio(12, 6);
  a.deepEqual(await sprechi(x.anna, 1), [{ mese, esito: 'buttato', categoria: 'latte', quantita: 5 }, { mese, esito: 'consumato', categoria: k, quantita: 1 }]);
  a.deepEqual((await sprechi(x.bruno, 2)).map(r => r.quantita), [4, 5, 1]); for (const n of [12, 500]) a.equal((await sprechi(x.anna, n)).length, 4); for (const n of [0, -3, null]) a.equal((await sprechi(x.anna, n)).length, 2);
  a.deepEqual(await sprechi(x.dario, 12), []); await a.rejects(x.visitatore.query('select * from public.sprechi(1)'), NEGATO);
});
test("nell'esportazione ci sono anche le categorie", async () => {
  const x = await casa(); await categoria(x.anna, 'Pappa'); await categoria(x.carla, 'Segreta'); a.deepEqual((await x.bruno.rpc('miei_dati')).categorie.map(c => c.nome), ['Pappa']);
});
test('ingressi, uscite, rimozioni e consumi mescolati: ognuno resta in un solo frigo, ogni frigo ha un proprietario', async () => {
  const x = await casa(), g = [x.anna, x.bruno, x.carla, x.dario], caso = l => l[Math.floor(Math.random() * l.length)]; for (const u of g) await metti(u, { quantita: 9 });
  const mossa = async u => { const k = Math.random();
    if (k < .4) { const chi = caso(g), i = await chi.rpc('crea_invito').catch(() => null); return i && u.rpc('accetta_invito', i.codice, true); }
    if (k < .6) return u.rpc('esci_dal_frigorifero'); if (k < .7) return u.rpc('rimuovi_membro', caso(g).id).catch(e => { if (e.code !== 'PT403') throw e; });
    const r = (await u.query('select id from public.articolo limit 1')).rows[0]; return r && u.rpc('registra_esito', uuid(), r.id, 'consumato', 1); };
  for (let i = 0; i < 25; i++) await Promise.all(g.map(mossa));
  a.equal(await x.uno('select count(*)::int from public.membro'), 4);
  a.deepEqual(await x.righe("select f.id from public.frigorifero f where (select count(*) from public.membro m where m.frigorifero = f.id and ruolo = 'proprietario') <> 1"), []);
  a.equal(await x.uno("select (select coalesce(sum(quantita), 0) from public.articolo) + (select coalesce(sum(quantita), 0) from public.movimento)")*1, 36);
});

// ---------------------------------------------------------------- Copia dalla 3.1
const V_ART = { id: 'a1', codice: null, nome: 'Latte', marca: 'Granarolo', categoria: 'latte', quantita: 2, posto: 'frigo', scadenza: '2027-01-05', stimata: true, aggiunto: '2026-12-20' };
const V_SPESA = { id: 's1', nome: 'Pane', categoria: 'pane', comprata: false }, V_MOV = { id: 'm1', nome: 'Uova', categoria: 'uova', esito: 'buttato', quando: '2026-12-21' };
const copia = (u, articoli = [], spesa = [], movimenti = []) => u.rpc('copia_31', JSON.stringify(articoli), JSON.stringify(spesa), JSON.stringify(movimenti));
const conta = async (u, t) => (await u.query('select * from public.' + t)).rowCount;

test('copia dalla 3.1: arrivano prodotti, spesa e movimenti, nel proprio frigo e a proprio nome', async () => {
  const x = await casa(); a.deepEqual(await copia(x.bruno, [V_ART], [V_SPESA], [V_MOV]), { prodotti: 1, spesa: 1, movimenti: 1 });
  const [p] = (await x.anna.query("select nome, marca, quantita, posto, scadenza::text, stimata, versione, creato_da, creato_il::date::text as il from public.articolo")).rows;
  a.deepEqual(p, { nome: 'Latte', marca: 'Granarolo', quantita: 2, posto: 'frigo', scadenza: '2027-01-05', stimata: true, versione: 1, creato_da: x.bruno.id, il: '2026-12-20' });
  const [m] = (await x.anna.query("select esito, quantita, quando::text, articolo->>'categoria' as categoria, creato_da from public.movimento")).rows;
  a.deepEqual(m, { esito: 'buttato', quantita: 1, quando: '2026-12-21', categoria: 'uova', creato_da: x.bruno.id });
  a.equal(await conta(x.carla, 'articolo'), 0); await a.rejects(copia(x.visitatore, [V_ART]), NEGATO);
});
test('ripetere la copia non crea doppioni e non fa tornare ciò che intanto si è consumato o tolto', async () => {
  const x = await casa(), nuovo = { ...V_ART, id: 'a2', nome: 'Burro' }; await copia(x.anna, [V_ART], [V_SPESA], [V_MOV]);
  a.deepEqual(await copia(x.anna, [V_ART], [V_SPESA], [V_MOV]), { prodotti: 0, spesa: 0, movimenti: 0 });
  await x.anna.rpc('registra_esito', uuid(), (await x.anna.query('select id from public.articolo')).rows[0].id, 'consumato', 2); await x.anna.query("delete from public.spesa where nome = 'Pane'");
  a.deepEqual(await copia(x.bruno, [V_ART, nuovo], [V_SPESA], [V_MOV]), { prodotti: 1, spesa: 0, movimenti: 0 }); a.deepEqual(await nomi(x.anna), ['Burro']);
});
test('due copie insieme: ogni prodotto una volta', async () => {
  const x = await casa(), tanti = Array.from({ length: 50 }, (_, i) => ({ ...V_ART, id: 'p' + i }));
  const r = await Promise.all([copia(x.anna, tanti), copia(x.bruno, tanti)]); a.equal(r[0].prodotti + r[1].prodotti, 50); a.equal(await conta(x.anna, 'articolo'), 50);
});
test('la voce che nella lista c\'è già non si ripete; se era presa, quella da prendere arriva', async () => {
  const x = await casa(); await x.anna.query(...inserisci('spesa', { id: uuid(), nome: 'PANE' })); await x.anna.query(...inserisci('spesa', { id: uuid(), nome: 'Mele', comprata: true }));
  a.equal((await copia(x.anna, [], [V_SPESA, { ...V_SPESA, id: 's2', nome: 'mele' }, { ...V_SPESA, id: 's3', nome: 'Sale' }])).spesa, 2);
  a.deepEqual((await x.anna.query("select nome from public.spesa where not comprata and nome <> 'PANE' order by creata_il desc")).rows.map(r => r.nome), ['mele', 'Sale']); // resta l'ordine di chi copia
});
test('copia dalla 3.1: oltre il tetto o con un dato non valido non cambia niente', async () => {
  const x = await casa(), tanti = (n, v) => Array.from({ length: n }, (_, i) => ({ ...v, id: 'p' + i, nome: 'P' + i }));
  await a.rejects(copia(x.anna, tanti(1001, V_ART), [V_SPESA]), { code: 'PT409' }); await a.rejects(copia(x.anna, [V_ART], tanti(301, V_SPESA)), { code: 'PT409' });
  for (const brutto of [{ nome: '' }, { posto: 'cantina' }, { quantita: 0 }, { scadenza: null }, { scadenza: 'domani' }, { id: null }, { id: 'x'.repeat(41) }]) await a.rejects(copia(x.anna, [V_ART, { ...V_ART, id: 'b', ...brutto }]), undefined, JSON.stringify(brutto));
  for (const brutto of [{ nome: null }, { nome: 'x'.repeat(121) }, { nome: 'a\nb' }, { categoria: '<b>' }, { esito: 'perso' }, { quando: '2999-01-01' }, { quando: null }]) await a.rejects(copia(x.anna, [V_ART], [], [{ ...V_MOV, ...brutto }]), undefined, JSON.stringify(brutto));
  await a.rejects(x.anna.rpc('copia_31', '{}', '[]', '[]'), { code: 'PT400' }); await a.rejects(x.anna.rpc('copia_31', null, '[]', '[]'), { code: 'PT400' });
  for (const t of ['articolo', 'spesa', 'movimento']) a.equal(await conta(x.anna, t), 0, t);
  a.equal((await copia(x.anna, tanti(500, V_ART), tanti(300, V_SPESA), tanti(2000, V_MOV))).prodotti, 500);
});
test('due telefoni che con la 3.1 dividevano il frigo copiano entrambi e poi si uniscono: niente doppioni', async () => {
  const x = await casa(), solo = { ...V_ART, id: 'a9', nome: 'Miele' }; await copia(x.anna, [V_ART], [V_SPESA], [V_MOV]);
  await copia(x.carla, [V_ART, solo], [V_SPESA], [V_MOV]); await metti(x.carla, { nome: 'Uova' });
  a.equal((await entra(x.anna, x.carla)).esito, 'ok'); a.deepEqual(await nomi(x.anna), ['Latte', 'Miele', 'Uova']); a.equal(await conta(x.anna, 'spesa'), 1); a.equal(await conta(x.anna, 'movimento'), 1);
  a.deepEqual(await copia(x.carla, [V_ART, solo], [V_SPESA], [V_MOV]), { prodotti: 0, spesa: 0, movimenti: 0 });
});
test('con la copia restano gli ultimi 5000 movimenti, e nessuno può riempire il database copiando e togliendo', async () => {
  const x = await casa(), molti = (n, da) => Array.from({ length: n }, (_, i) => ({ ...V_MOV, id: 'm' + (da + i) }));
  await copia(x.anna, [], [], molti(5000, 0)); await copia(x.anna, [], [], molti(100, 5000)); a.equal(await conta(x.anna, 'movimento'), 5000);
  await a.rejects(copia(x.anna, [], [], molti(5000, 6000)), { code: 'PT409' });
});
});
