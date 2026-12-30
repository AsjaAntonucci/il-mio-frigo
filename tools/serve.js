// Server locale solo per le prove nel browser.
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'app');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => {
  if (q.url.startsWith('/demo.html')) { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(fs.readFileSync(path.join(__dirname, 'demo.html'))); }
  const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f));
}).listen(8123, '127.0.0.1');
