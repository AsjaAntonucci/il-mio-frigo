// Coerenza tra i file: ciò che si dimentica più facilmente quando si aggiunge qualcosa.
const test = require('node:test'), a = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('app/index.html'), sw = read('app/sw.js'), css = read('app/style.css');
test('la versione è la stessa ovunque', () => {
  const v = JSON.parse(read('package.json')).version;
  a.equal(require('../app/js/config.js').version, v); a.ok(read('android/app/build.gradle').includes('versionName "' + v + '"')); a.ok(read('CHANGELOG.md').includes('## ' + v));
});
test('ogni file della pagina è anche nella memoria senza internet', () => {
  const list = eval(/const FILES = (\[[^\]]*\])/.exec(sw)[1]);
  [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).forEach(f => a.ok(list.includes(f), f));
  list.filter(f => f !== './').forEach(f => a.ok(fs.existsSync(path.join(__dirname, '../app', f)), f));
});
test('i servizi per le foto sono permessi ovunque', () => {
  const csp = /content="(default-src[^"]+)"/.exec(html)[1], img = /img-src([^;]+)/.exec(csp)[1], net = /connect-src([^;]+)/.exec(csp)[1];
  const F = require('../app/js/foto.js'), java = read('android/app/src/main/java/it/casa/frigo/MainActivity.java');
  const re = n => new RegExp('^(?:' + new RegExp(n + ' = "([^"]+)"').exec(java)[1].replace(/\\\\/g, '\\') + ')$');
  ['images.openfoodfacts.org', 'images.openbeautyfacts.org', 'images.openproductsfacts.org', 'images.openpetfoodfacts.org', 'upload.wikimedia.org', 'thumb.wikimedia.org'].forEach(x => {
    a.ok(F.safe('https://' + x + '/a.jpg'), x); a.ok(img.includes('https://' + x), x); a.match(x, re('PHOTOS')); a.match(x, eval(/const SITI = (.+);/.exec(sw)[1]));
  });
  ['altro', 'igiene', 'casa', 'animali'].forEach(k => { const u = F.url({ name: 'Prova', food: k }); a.ok(net.includes(new URL(u).origin), u); a.match(u, re('LOOKUP')); });
  a.doesNotMatch('https://male.it/?https://world.openfoodfacts.org/api/', re('LOOKUP'));
});
test('niente che manchi alle WebView vecchie', () => {
  fs.readdirSync(path.join(__dirname, '../app/js')).forEach(f => { const s = read('app/js/' + f).replace(/'(?:[^'\\\n]|\\.)*'/g, "''"); a.doesNotMatch(s, /\?\.[a-z_([]|\?\?/i, f); a.doesNotMatch(s, /\b(async|await)\b/, f); });
  const free = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@supports[\s\S]*$/, '');
  a.doesNotMatch(free, /display:\s*grid|[^-]gap:|position:\s*sticky|[^-]filter:/);
});
