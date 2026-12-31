import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { citati, daConservare, scriviSw } from './sw-build.ts'

const BASE = '/il-mio-frigo/'
const PAGINA = `<link href="${BASE}img/icona-192.png"><script src="${BASE}avvio.js"></script><script src="${BASE}assets/index-b.js"></script>`
let cartella: string
const scrivi = (nome: string, testo: string) => { writeFileSync(join(cartella, nome), testo) }
beforeEach(() => {
  cartella = mkdtempSync(join(tmpdir(), 'frigo-sw-'))
  for (const c of ['assets', 'img']) mkdirSync(join(cartella, c))
  for (const f of ['avvio.js', 'manifest.webmanifest', 'licenze.txt', 'licenza-caratteri.txt', 'assets/index-b.js', 'assets/index-a.css', 'assets/testo-c.woff2', 'assets/lettore-d.wasm', 'img/icona-192.png']) scrivi(f, f)
  scrivi('index.html', PAGINA)
})
afterEach(() => { rmSync(cartella, { recursive: true, force: true }) })
const pubblica = async () => { await scriviSw(cartella, BASE); return readFileSync(join(cartella, 'sw.js'), 'utf8') }

test('si conserva tutto ciò che serve alla pagina; non il lettore né le licenze', () => {
  expect(daConservare(cartella)).toEqual(['./', 'assets/index-a.css', 'assets/index-b.js', 'assets/testo-c.woff2', 'avvio.js', 'img/icona-192.png', 'manifest.webmanifest'])
})
test('ogni file di public/ citato dalla pagina vera è conservato', () => {
  const chiesti = citati(readFileSync('index.html', 'utf8'), '/').filter((f) => !f.startsWith('src/'))
  expect(chiesti).toEqual(expect.arrayContaining(['avvio.js', 'manifest.webmanifest', 'img/icona-192.png']))
  expect(chiesti.filter((f) => !daConservare('public').includes(f))).toEqual([])
})
test.each(['assets/sparito.js', 'licenze.txt'])('se la pagina cita %s, che non si conserva, la compilazione si ferma', async (f) => {
  scrivi('index.html', `${PAGINA}<script src="${BASE}${f}"></script>`)
  await expect(pubblica()).rejects.toThrow(f)
})
test('stessa compilazione, stesso file; cambia un solo contenuto, cambia la versione', async () => {
  const versione = async () => /casa4-\w+|VERSIONE = "\w+"/.exec(await pubblica())?.[0]
  const testo = await pubblica(), prima = await versione()
  // Il secondo giro trova anche sw.js, che non deve contare.
  expect(await pubblica()).toBe(testo)
  for (const [f, vero] of [['index.html', PAGINA], ['avvio.js', 'avvio.js'], ['assets/testo-c.woff2', 'assets/testo-c.woff2']] as const) {
    scrivi(f, `${vero} `)
    expect(await versione()).not.toBe(prima)
    scrivi(f, vero)
  }
  expect(await pubblica()).toBe(testo)
})
test('è un programma solo, che i browser leggono come script normale', async () => {
  const codice = await pubblica(), ascolti: string[] = []
  expect(codice).not.toMatch(/^\s*(import|export)\b/m)
  runInNewContext(codice, { URL, self: { location: new URL('https://casa.example/sw.js'), addEventListener: (t: string) => { ascolti.push(t) } } })
  expect(ascolti.sort()).toEqual(['activate', 'fetch', 'install', 'message'])
})
