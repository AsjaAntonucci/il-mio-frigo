/* Indirizzi pubblici: la chiave "publishable" è fatta per stare nelle app. I dati sono protetti da token e cifratura. */
(function (root) {
  const version = '3.1.0';
  const c = { version: version, credits: 'https://github.com/AsjaAntonucci/il-mio-frigo/blob/v' + version + '/docs/crediti-foto.md', api: 'https://voegoxlicsodsnzipdsz.supabase.co/rest/v1/rpc/', key: 'sb_publishable_hMGhtVAifAXY4NRHx8kr_w_ChCsW1HJ', web: 'https://asjaantonucci.github.io/il-mio-frigo/' };
  if (typeof module !== 'undefined') module.exports = c; else root.Config = c;
})(this);
