/* Scansione nel browser (iPhone e web). Sull'app Android si usa la fotocamera nativa. */
window.Camera = (function () {
  'use strict';
  let lib;
  function load() {
    return lib || (lib = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'lib/zxing.js'; s.onerror = () => { lib = null; no(new Error('zxing')); };
      s.onload = () => { window.ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => 'lib/zxing_reader.wasm' } }); ok(window.ZXingWASM); };
      document.head.appendChild(s);
    }));
  }
  // Legge finché il video resta sulla pagina: togliere la finestra spegne la fotocamera.
  function read(video, qr, found, failed) {
    let last = '';
    const alive = () => document.body.contains(video);
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });
    Promise.all([load(), navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } })]).then(r => {
      const zx = r[0], stream = r[1], stop = () => stream.getTracks().forEach(t => t.stop());
      if (!alive()) return stop();
      video.srcObject = stream; const p = video.play(); if (p) p.catch(() => 0);
      const opt = { formats: qr ? ['QRCode'] : ['EAN13', 'EAN8', 'UPCA'], tryHarder: true, maxNumberOfSymbols: 1 };
      const step = () => {
        if (!alive()) return stop();
        if (!video.videoWidth) return setTimeout(step, 120);
        const k = Math.min(1, 1280 / video.videoWidth); canvas.width = video.videoWidth * k; canvas.height = video.videoHeight * k;
        g.drawImage(video, 0, 0, canvas.width, canvas.height);
        zx.readBarcodes(g.getImageData(0, 0, canvas.width, canvas.height), opt).then(list => {
          const t = list[0] && list[0].text;
          if (t && alive() && (qr || t === last)) { stop(); return found(t); } // codici a barre: due letture uguali
          if (t) last = t;
          setTimeout(step, 100);
        }).catch(() => { stop(); if (alive()) failed('Il lettore di codici non parte su questo telefono.'); });
      };
      step();
    }).catch(e => { if (alive()) failed(e && e.name === 'NotAllowedError' ? 'La fotocamera è bloccata: consentila nelle impostazioni del browser per questo sito.' : 'La fotocamera non si avvia.'); });
  }
  return { ok: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly), read: read };
})();
