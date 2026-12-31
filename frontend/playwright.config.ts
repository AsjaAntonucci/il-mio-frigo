import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

const sito = (porta: number, modo: string) => ({
  command: `npx vite build --mode ${modo} --logLevel warn && npx vite preview --mode ${modo} --host 127.0.0.1 --port ${porta} --strictPort`,
  url: `http://127.0.0.1:${porta}/il-mio-frigo/`,
  reuseExistingServer: false,
})

const EDGE = process.platform === 'win32' ? { channel: 'msedge' } : {}

/**
 * Usa Edge già installato sul computer; altrove il Chromium di Playwright. Prova le versioni compilate, con la politica dei contenuti vera.
 * Tutto tranne "componenti" vuole Supabase locale acceso: npx supabase start, dalla radice del progetto.
 */
// Firefox su Windows non salva dove il percorso è troppo lungo.
const SCARICATI = join(tmpdir(), 'frigo-scaricati')

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 6,
  timeout: 30_000,
  reporter: 'line',
  // Una pagina servita da sw.js non passa dalle reti finte delle prove: si permette solo dove è lui la cosa da provare.
  use: { locale: 'it-IT', serviceWorkers: 'block' },
  projects: [
    { name: 'componenti', testMatch: ['componenti.spec.ts', 'scelta.spec.ts'], use: { ...EDGE, baseURL: 'http://127.0.0.1:4180/il-mio-frigo/' } },
    { name: 'frigo', testMatch: 'frigo.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'categorie', testMatch: 'categorie.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'aggiungi', testMatch: 'aggiungi.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'scansione', testMatch: 'scansione.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'spesa', testMatch: 'spesa.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'ricette', testMatch: 'ricette.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'profilo', testMatch: 'profilo.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'condivisione', testMatch: 'condivisione.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'account', testMatch: 'account.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'importa', testMatch: 'importa.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'rete', testMatch: 'rete.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    { name: 'finale', testMatch: 'finale.spec.ts', use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
    // Ha un sito suo, che la prova cambia come farebbe una pubblicazione.
    { name: 'versione', testMatch: 'versione.spec.ts', use: { ...EDGE, serviceWorkers: 'allow' } },
    // Le stesse prove negli altri motori: npx playwright install firefox webkit. La fotocamera finta c'è solo in Edge.
    ...(['firefox', 'webkit'] as const).flatMap((browserName) => [
      { name: browserName, testMatch: ['finale', 'frigo', 'categorie', 'aggiungi', 'spesa', 'ricette', 'profilo', 'condivisione', 'account', 'importa', 'rete'].map((f) => `${f}.spec.ts`), use: { browserName, launchOptions: { downloadsPath: SCARICATI }, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
      { name: `${browserName}-componenti`, testMatch: ['componenti.spec.ts', 'scelta.spec.ts'], use: { browserName, baseURL: 'http://127.0.0.1:4180/il-mio-frigo/' } },
      { name: `${browserName}-versione`, testMatch: 'versione.spec.ts', use: { browserName, serviceWorkers: 'allow' as const } },
    ]),
    // Con --no-deps si misura da sola.
    { name: 'velocita', testMatch: 'velocita.spec.ts', dependencies: ['componenti', 'frigo', 'categorie', 'aggiungi', 'scansione', 'spesa', 'ricette', 'profilo', 'condivisione', 'account', 'importa', 'rete', 'finale', 'versione', 'firefox', 'webkit', 'firefox-componenti', 'webkit-componenti', 'firefox-versione', 'webkit-versione'], use: { ...EDGE, baseURL: 'http://127.0.0.1:4181/il-mio-frigo/' } },
  ],
  webServer: [sito(4180, 'campionario'), sito(4181, 'locale')],
})
