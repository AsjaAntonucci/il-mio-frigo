// Un PostgreSQL temporaneo su questo computer, per le prove dell'archivio. Non tocca mai quello vero.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), run = require('node:child_process').execFileSync;
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

/** File di supabase/ con gli a capo di Linux: su Windows Git può cambiarli. */
const sql = f => fs.readFileSync(path.join(__dirname, '../supabase', f), 'utf8').replace(/\r\n/g, '\n');

/** Le connessioni di una prova, che lo spegnimento chiude tutte. */
const connessioni = (port, spegni) => {
  const pg = require('pg'), pools = [];
  let fine = false;
  return {
    pool: db => { const p = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: db, max: 20 }); p.on('error', e => { if (!fine) throw e; }); pools.push(p); return p; }, // allo spegnimento il server chiude le connessioni rimaste
    async chiudi(p) { pools.splice(pools.indexOf(p), 1); await p.end(); },
    async ferma() { fine = true; await Promise.all(pools.map(p => p.end())); spegni(); }
  };
};

// Su Windows PostgreSQL gira in Docker, con l'immagine di Supabase già scaricata: i tre schermi blu del
// 30 e 31 dicembre 2026 sono arrivati tutti mentre lo si avviava direttamente.
async function inDocker() {
  const docker = (...args) => run('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  let immagine;
  try { immagine = docker('images', '--format', '{{.Repository}}:{{.Tag}}', 'public.ecr.aws/supabase/postgres').split('\n')[0]; } catch { throw new Error('Docker è spento: aprilo e riprova'); }
  if (!immagine) throw new Error('Manca l\'immagine di PostgreSQL: esegui prima npx supabase start');
  const nome = 'frigo-pg-' + process.pid;
  // Un archivio nuovo e vuoto, non quello di Supabase. Risponde solo a questo computer.
  docker('run', '-d', '--rm', '--name', nome, '-p', '127.0.0.1::5432', '--user', 'postgres', '--entrypoint', 'bash', immagine, '-c',
    'initdb -D /tmp/dati -U postgres -A trust -E UTF8 --locale=C --no-sync && echo "host all all all trust" >> /tmp/dati/pg_hba.conf && exec postgres -D /tmp/dati -c listen_addresses=* -c fsync=off -c max_connections=300');
  const c = connessioni(+docker('port', nome, '5432/tcp').split('\n')[0].split(':').pop(), () => docker('rm', '-f', nome));
  for (let i = 0; ; i++) {
    const p = c.pool('postgres');
    try { await p.query('select 1'); await c.chiudi(p); return c; } catch (e) {
      await c.chiudi(p);
      if (i === 100) { await c.ferma(); throw e; }
      await new Promise(ok => setTimeout(ok, 200));
    }
  }
}

async function avvia() {
  if (process.platform === 'win32') return inDocker();
  const pacchetti = path.join(__dirname, '../node_modules/@embedded-postgres');
  if (!fs.existsSync(pacchetti)) throw new Error('Manca il PostgreSQL di prova: esegui prima npm install');
  const dir = path.join(os.tmpdir(), 'frigo-pg-' + process.pid), dati = path.join(dir, 'dati');
  const programmi = path.join(dir, 'pg'), prog = (nome, args) => run(path.join(programmi, 'bin', nome), args, { stdio: 'ignore' });
  fs.mkdirSync(dir); fs.symlinkSync(path.join(pacchetti, fs.readdirSync(pacchetti)[0], 'native'), programmi, 'junction');
  const port = await freePort();
  prog('initdb', ['-D', dati, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C', '--no-sync']);
  prog('pg_ctl', ['-D', dati, '-w', '-l', path.join(dir, 'log.txt'), '-o', '-p ' + port + ' -c listen_addresses=127.0.0.1 -c fsync=off -c max_connections=300', 'start']);
  return connessioni(port, () => {
    prog('pg_ctl', ['-D', dati, '-w', '-m', 'fast', 'stop']);
    fs.unlinkSync(programmi); // prima il collegamento, poi la cartella
    fs.rmSync(dir, { recursive: true, force: true });
  });
}
module.exports = { avvia, sql };
