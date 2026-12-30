// camera_web.mjs <cartella> <barre|qr>: Edge con una fotocamera finta (video y4m); controlla che la scansione web riconosca il codice.
import { spawn } from 'node:child_process';
const [dir, mode] = process.argv.slice(2), port = mode === 'qr' ? 9333 : 9334;
const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + port, '--user-data-dir=' + dir.replace(/\//g, '\\') + '\\edge-' + mode, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + dir + '/' + mode + '.y4m', '--window-size=600,1000', 'http://localhost:8123/']);
const wait = ms => new Promise(r => setTimeout(r, ms)); let t;
for (let i = 0; i < 40 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page' && x.url.includes('8123')); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
const js = e => new Promise(r => { ws.onmessage = m => r(JSON.parse(m.data).result?.result?.value); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })); });
await wait(2500);
console.log(mode, await js(`(async()=>{const T=t=>[...document.querySelectorAll('button')].filter(b=>b.textContent.trim().startsWith(t)).pop().click();
  ${mode === 'qr' ? "T('Collega dispositivi');T('Inquadra il QR')" : "T('Scansiona')"}; const s=document.querySelector('.camera')?'camera aperta':'niente camera';
  for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,250)); if(!document.querySelector('.camera')&&!/Cerco/.test(document.querySelector('.foglio')?.innerText)) break;}
  const n=document.querySelector('.foglio input'); return [s, document.querySelector('.foglio').innerText.split('\\n')[0], n&&n.value].join(' | ')})()`));
ws.close(); p.kill();
