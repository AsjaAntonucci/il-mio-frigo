// Un PostgreSQL temporaneo su questo computer, per le prove dell'archivio. Non tocca mai quello vero.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), run = require('node:child_process').execFileSync;
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

/** File di supabase/ con gli a capo di Linux: su Windows Git può cambiarli. */
const sql = f => fs.readFileSync(path.join(__dirname, '../supabase', f), 'utf8').replace(/\r\n/g, '\n');

async function avvia() {
  const pacchetti = path.join(__dirname, '../node_modules/@embedded-postgres');
  if (!fs.existsSync(pacchetti)) throw new Error('Manca il PostgreSQL di prova: esegui prima npm install');
  const pg = require('pg'), dir = path.join(os.tmpdir(), 'frigo-pg-' + process.pid), dati = path.join(dir, 'dati'), pools = [];
  // I programmi si avviano da un collegamento corto: su Windows un percorso oltre 260 caratteri non parte.
  const programmi = path.join(dir, 'pg'), prog = (nome, args) => run(path.join(programmi, 'bin', nome), args, { stdio: 'ignore' });
  fs.mkdirSync(dir); fs.symlinkSync(path.join(pacchetti, fs.readdirSync(pacchetti)[0], 'native'), programmi, 'junction');
  const port = await freePort();
  prog('initdb', ['-D', dati, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync']);
  prog('pg_ctl', ['-D', dati, '-w', '-l', path.join(dir, 'log.txt'), '-o', '-p ' + port + ' -c listen_addresses=127.0.0.1 -c fsync=off -c max_connections=300', 'start']);
  return {
    pool: db => { const p = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: db, max: 20 }); pools.push(p); return p; },
    async chiudi(p) { pools.splice(pools.indexOf(p), 1); await p.end(); },
    async ferma() {
      await Promise.all(pools.map(p => p.end()));
      prog('pg_ctl', ['-D', dati, '-w', '-m', 'fast', 'stop']);
      fs.unlinkSync(programmi); // prima il collegamento, poi la cartella
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}
module.exports = { avvia, sql };
