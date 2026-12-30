// online.mjs <cartella> <frammento #unisci>: apre il sito pubblicato come iPhone, si collega, poi lo riapre senza rete.
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const [dir, hash] = process.argv.slice(2), U = 'https://asjaantonucci.github.io/il-mio-frigo/', wait = ms => new Promise(r => setTimeout(r, ms));
async function run(port, extra, url, job, shot) {
  const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + port, '--user-data-dir=' + dir.replace(/\//g, '\\') + '\\edge-online', '--user-agent=Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', '--window-size=500,950', ...extra, url]);
  let t; for (let i = 0; i < 40 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page' && x.url.includes('github.io')); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const w = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (w[d.id]) w[d.id](d.result); };
  const cmd = (method, params) => new Promise(r => { w[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  await wait(3000);
  const r = await cmd('Runtime.evaluate', { expression: `(async()=>{const T=t=>{const b=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim().startsWith(t)).pop(); if(!b) throw new Error('manca '+t); b.click()}, W=ms=>new Promise(r=>setTimeout(r,ms)); ${job}})()`, awaitPromise: true, returnByValue: true });
  console.log(JSON.stringify(r.result.value ?? r.exceptionDetails?.exception?.description));
  fs.writeFileSync(`${dir}/${shot}.png`, Buffer.from((await cmd('Page.captureScreenshot', {})).data, 'base64'));
  await Promise.race([cmd('Browser.close', {}), wait(1500)]); ws.close(); await wait(1500); p.kill();
}
await run(9341, [], U + hash, `const a=document.querySelector('.foglio h1').innerText; T('Usa in Safari'); T('Collega'); await W(5000); await Promise.race([navigator.serviceWorker.ready,W(8000)]); const k=await caches.keys(); return [a,document.querySelectorAll('.cosa').length,location.hash,k,k[0]&&(await(await caches.open(k[0])).keys()).length]`, 'online');
await run(9342, ['--host-resolver-rules=MAP * ~NOTFOUND'], U, `let f='rete spenta'; try{await fetch('https://world.openfoodfacts.org/'); f='rete ACCESA'}catch(e){}; return [f,document.querySelectorAll('.cosa').length,document.querySelector('h1').innerText]`, 'senza-rete');
