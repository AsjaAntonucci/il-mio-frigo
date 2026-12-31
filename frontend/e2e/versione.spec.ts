import { createHash, randomUUID } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { test as base, expect, type Page } from '@playwright/test'
import { scriviSw } from '../sw-build.ts'
import { SUPABASE } from './aiuti.ts'
import { controllaAperta, MISURE, scatta } from './controlli.ts'

const BASE = '/il-mio-frigo/'
const TIPI: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.txt': 'text/plain' }

/** Un sito come quello vero: solo file, e un browser che per dieci minuti si fida della sua copia. */
class Sito {
  acceso = true
  cartella = mkdtempSync(join(tmpdir(), 'frigo-sito-'))
  radice = ''
  private server = createServer((q, r) => {
    if (!this.acceso) { q.socket.destroy(); return }
    const nome = new URL(q.url ?? '', 'http://x').pathname.slice(BASE.length), file = join(this.cartella, nome === '' || nome.endsWith('/') ? `${nome}index.html` : nome)
    if (!existsSync(file)) { r.writeHead(404).end(); return }
    r.writeHead(200, { 'content-type': TIPI[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(file))
  })
  /** Al posto di Supabase, su un altro indirizzo come quello vero. Le reti finte di Playwright in WebKit non vedono le pagine servite da sw.js. */
  segreto = `segreto-${randomUUID()}`
  archivio = ''
  private supabase = createServer((_, r) => { r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end(JSON.stringify([{ nome: this.segreto }])) })
  async apri() {
    const [sito, archivio] = await Promise.all([this.server, this.supabase].map((s) => new Promise<string>((fatto) => { s.listen(0, '127.0.0.1', () => { fatto(`http://127.0.0.1:${(s.address() as AddressInfo).port}`) }) })))
    this.radice = `${sito ?? ''}${BASE}`
    this.archivio = archivio ?? ''
  }
  chiudi() { for (const s of [this.server, this.supabase]) { s.closeAllConnections(); s.close() } rmSync(this.cartella, { recursive: true, force: true }) }
  spegni() { this.acceso = false; this.server.closeAllConnections() }
  svuota() { for (const f of readdirSync(this.cartella)) rmSync(join(this.cartella, f), { recursive: true }) }
  /** La 4.0. Ogni numero è una pubblicazione: cambiano la pagina e il nome di un programma caricato a parte. */
  async pubblica4(numero: number) {
    cpSync('dist-locale', this.cartella, { recursive: true })
    const assets = join(this.cartella, 'assets'), vecchio = readdirSync(assets).find((f) => /^lettura-.*\.js$/.test(f)) ?? '', nuovo = `lettura-prova${numero}.js`
    for (const f of readdirSync(assets).filter((x) => x.endsWith('.js'))) {
      const testo = readFileSync(join(assets, f), 'utf8').replaceAll(vecchio, nuovo).replaceAll(SUPABASE, this.archivio)
      rmSync(join(assets, f))
      writeFileSync(join(assets, f === vecchio ? nuovo : f), testo)
    }
    const pagina = join(this.cartella, 'index.html')
    writeFileSync(pagina, readFileSync(pagina, 'utf8').replace('</title>', `</title><meta name="prova" content="${numero}" />`).replace(SUPABASE, this.archivio))
    await scriviSw(this.cartella, BASE)
  }
  /** La 3.1 vera, preparata come fa tools/pubblica.sh. Il suo archivio in rete è quello vero: qui non lo deve chiamare. */
  pubblica31(dove = '') {
    const c = join(this.cartella, dove)
    cpSync('../app', c, { recursive: true })
    const cambia = (f: string, da: string, a: string) => { const t = readFileSync(join(c, f), 'utf8'); expect(t).toContain(da); writeFileSync(join(c, f), t.replace(da, a)) }
    cambia('sw.js', 'frigo-VERSIONE', `frigo-${createHash('sha1').update(readFileSync('../app/js/app.js')).digest('hex').slice(0, 10)}`)
    cambia('js/config.js', 'https://voegoxlicsodsnzipdsz.supabase.co', 'http://127.0.0.1:9')
  }
}

const test = base.extend<{ sito: Sito; apri: (percorso?: string) => Promise<Page> }>({
  sito: async ({ context }, usa) => {
    const sito = new Sito()
    await sito.apri()
    await context.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort())
    await usa(sito)
    sito.chiudi()
  },
  apri: async ({ context, sito }, usa) => {
    await usa(async (percorso = '') => { const p = await context.newPage(); await p.goto(sito.radice + percorso); return p })
  },
})

const conta = (page: Page) => page.evaluate(() => 'serviceWorker' in navigator)
const numero = (page: Page) => page.locator('meta[name=prova]').getAttribute('content')
const avviso = (page: Page) => page.getByText('È disponibile una versione nuova')
const ePorta = (page: Page) => expect(page.getByRole('heading', { level: 1, name: 'Apri il tuo frigo' })).toBeVisible()
const e31 = (page: Page) => expect(page.locator('#nav')).toContainText('Sprechi')
const memorie = (page: Page) => page.evaluate(() => caches.keys())
/** Aspetta che la versione pubblicata sia installata e, se può, attiva. */
const installata = (page: Page) => page.evaluate(async () => { await navigator.serviceWorker.ready })
/** Ciò che il browser fa da solo quando si riapre l'app. */
const cerca = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update() })
/** Sul sito vero la 3.1 lo fa da sola: qui no, perché lo chiede solo in https. */
const registra31 = (page: Page) => page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready })
const segna = (page: Page) => page.evaluate(() => { document.documentElement.dataset['segno'] = 'mai ricaricata' })
const maiRicaricata = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-segno', 'mai ricaricata')

test.beforeEach(async ({ sito, apri }) => {
  await sito.pubblica4(1)
  const p = await apri('licenze.txt')
  const sa = await conta(p)
  await p.close()
  test.skip(!sa, 'Questo browser di prova non ha i service worker')
})

test('aperta una volta, si riapre senza rete', async ({ sito, apri }) => {
  const prima = await apri()
  await ePorta(prima)
  await installata(prima)
  await expect(avviso(prima)).toHaveCount(0)
  await prima.close()
  sito.spegni()
  for (const percorso of ['', 'index.html', '?da=casa#/iscriviti']) {
    const p = await apri(percorso)
    await expect(p.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await p.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === 'loaded').length))).toBe(2)
    await p.close()
  }
})

test('versione nuova: avvisa, non ricarica da sola, "Aggiorna" cambia solo la scheda toccata', async ({ sito, apri }) => {
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const a = await apri(), b = await apri()
  for (const p of [a, b]) { await ePorta(p); await segna(p); await p.getByLabel('Email').fill('anna@example.com') }
  sito.svuota()
  await sito.pubblica4(2)
  await cerca(a)
  for (const p of [a, b]) {
    await expect(avviso(p)).toBeVisible()
    await maiRicaricata(p)
    await expect(p.getByLabel('Email')).toHaveValue('anna@example.com')
  }
  await a.getByRole('button', { name: 'Aggiorna' }).click()
  await expect.poll(() => numero(a)).toBe('2')
  await ePorta(a)
  await expect(avviso(a)).toHaveCount(0)
  // L'altra scheda resta com'era, e un pezzo della sua versione, che sul sito non c'è più, arriva ancora.
  await maiRicaricata(b)
  await expect(b.getByLabel('Email')).toHaveValue('anna@example.com')
  expect(existsSync(join(sito.cartella, 'assets/lettura-prova1.js'))).toBe(false)
  expect(await b.evaluate((u) => fetch(u).then((r) => r.ok), `${BASE}assets/lettura-prova1.js`)).toBe(true)
  await b.getByRole('button', { name: 'Aggiorna' }).click()
  await expect.poll(() => numero(b)).toBe('2')
})

test('versione nuova già in attesa all\'apertura: avvisa; chiuse tutte le schede passa da sola', async ({ sito, apri }) => {
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const a = await apri()
  sito.svuota()
  await sito.pubblica4(2)
  await cerca(a)
  await expect(avviso(a)).toBeVisible()
  const b = await apri()
  expect(await numero(b)).toBe('1')
  await expect(avviso(b)).toBeVisible()
  await a.close()
  await b.close()
  await expect(async () => {
    const c = await apri(), n = await numero(c)
    await expect(avviso(c)).toHaveCount(n === '2' ? 0 : 1)
    await c.close()
    expect(n).toBe('2')
  }).toPass()
})

test('una pubblicazione a metà non si installa: resta la versione di prima', async ({ sito, apri }) => {
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const a = await apri()
  sito.svuota()
  await sito.pubblica4(2)
  rmSync(join(sito.cartella, 'avvio.js'))
  await cerca(a).catch(() => { /* Alcuni browser lo segnalano. */ })
  await expect.poll(() => a.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r?.installing && !r?.waiting })).toBe(true)
  await expect(avviso(a)).toHaveCount(0)
  expect(await memorie(a)).toHaveLength(1)
  sito.spegni()
  await a.reload()
  expect(await numero(a)).toBe('1')
})

const FRIGO31 = { items: [{ id: 'x1', name: 'Latte di prova', food: 'latte', place: 'frigo', qty: 1, exp: '2099-01-01' }] }
/** Un telefono con la 3.1 installata e un prodotto dentro. */
async function telefono31(sito: Sito, apri: (percorso?: string) => Promise<Page>) {
  sito.svuota()
  sito.pubblica31()
  const p = await apri()
  await p.evaluate((d) => { localStorage.setItem('frigo-v1', JSON.stringify(d)) }, FRIGO31)
  await p.reload()
  await e31(p)
  await expect(p.getByText('Latte di prova').first()).toBeVisible()
  await registra31(p)
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  return p
}
const dati31 = (page: Page) => page.evaluate(() => localStorage.getItem('frigo-v1'))

test('dalla 3.1 alla 4.0: passa da sola, i dati restano, la 3.1 si apre in v3/', async ({ sito, apri }) => {
  test.slow()
  const vecchia = await telefono31(sito, apri)
  const dati = await dati31(vecchia), sue = (await memorie(vecchia)).filter((n) => n.startsWith('frigo-'))
  expect(sue.length).toBeGreaterThan(0)
  await segna(vecchia)
  sito.svuota()
  await sito.pubblica4(1)
  sito.pubblica31('v3')
  await registra31(vecchia)
  await cerca(vecchia)
  await expect.poll(async () => (await memorie(vecchia)).some((n) => n.startsWith('casa4-'))).toBe(true)
  await expect.poll(() => vecchia.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r?.installing && !r?.waiting })).toBe(true)
  // Chi la sta usando continua: il sito non ha più i suoi file, la memoria sì.
  await maiRicaricata(vecchia)
  expect(await vecchia.evaluate((u) => fetch(u).then((r) => r.ok), `${BASE}lib/zxing.js`)).toBe(true)
  await vecchia.close()

  const nuova = await apri()
  await ePorta(nuova)
  await installata(nuova)
  await expect(avviso(nuova)).toHaveCount(0)
  expect(await dati31(nuova)).toBe(dati)
  expect(await memorie(nuova)).toEqual(expect.arrayContaining(sue))
  await nuova.close()

  // Il collegamento creato dal tablet arriva alla 3.1, con il suo codice.
  const invito = await apri(`#unisci=${'a'.repeat(24)}.${'b'.repeat(43)}`)
  await expect(invito).toHaveURL(`${sito.radice}v3/`)
  await e31(invito)
  await expect(invito.locator('#layer')).toContainText(/unisc|colleg/i)
  await registra31(invito)
  await expect.poll(() => invito.evaluate(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/v3/sw.js'))).toBe(true)
  expect(await memorie(invito)).toEqual(expect.arrayContaining([expect.stringMatching(/^casa4-/), ...sue]))
  await invito.close()

  sito.spegni()
  const v3 = await apri('v3/')
  await e31(v3)
  await expect(v3.getByText('Latte di prova').first()).toBeVisible()
  await v3.close()
  const ancora = await apri()
  await ePorta(ancora)
  expect(await numero(ancora)).toBe('1')
  expect((JSON.parse(await dati31(ancora) ?? '') as typeof FRIGO31).items).toEqual((JSON.parse(dati ?? '') as typeof FRIGO31).items)
})

test('ritorno indietro: rimessa la 3.1, il telefono torna alla 3.1', async ({ sito, apri }) => {
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const a = await apri()
  await segna(a)
  sito.svuota()
  sito.pubblica31()
  await cerca(a)
  await expect(avviso(a)).toBeVisible()
  await maiRicaricata(a)
  await a.getByRole('button', { name: 'Aggiorna' }).click()
  await e31(a)
  await a.close()
  sito.spegni()
  await e31(await apri())
})

test('nelle memorie ci sono solo file del sito, niente di Supabase', async ({ sito, apri }) => {
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const p = await apri()
  await ePorta(p)
  expect(await p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  expect(await p.evaluate((u) => fetch(u).then((r) => r.text()), `${sito.archivio}/rest/v1/prodotto`)).toContain(sito.segreto)
  const conservati = await p.evaluate(async () => {
    const tutti: [string, string][] = []
    for (const n of await caches.keys()) { const m = await caches.open(n); for (const r of await m.keys()) tutti.push([r.url, await (await m.match(r))?.text() ?? '']) }
    return tutti
  })
  expect(conservati.length).toBeGreaterThan(8)
  expect(conservati.map(([u]) => u).filter((u) => !u.startsWith(sito.radice))).toEqual([])
  expect(conservati.filter(([, testo]) => testo.includes(sito.segreto))).toEqual([])
})

test('il manifest dice la stessa app della 3.1, con i colori nuovi, e le sue icone ci sono', async ({ sito, apri }) => {
  const p = await apri()
  const m = await p.evaluate(async () => {
    const indirizzo = document.querySelector<HTMLLinkElement>('link[rel=manifest]')?.href ?? ''
    const dati = await (await fetch(indirizzo)).json() as { start_url: string; scope: string; theme_color: string; background_color: string; icons: { src: string; sizes: string }[] }
    const icone = await Promise.all(dati.icons.map(async (i) => { const b = await createImageBitmap(await (await fetch(new URL(i.src, indirizzo))).blob()); return `${b.width}x${b.height}` === i.sizes }))
    return { avvio: new URL(dati.start_url, indirizzo).href, ambito: new URL(dati.scope, indirizzo).href, colori: [dati.theme_color, dati.background_color], icone, indirizzo }
  })
  expect(m).toEqual({ avvio: sito.radice, ambito: sito.radice, colori: ['#14452F', '#DFEBE6'], icone: [true, true, true], indirizzo: `${sito.radice}manifest.webmanifest` })
})

test('l\'avviso a tutte le misure e con il testo al 200%', async ({ sito, apri }) => {
  test.slow()
  const prima = await apri()
  await installata(prima)
  await prima.close()
  const p = await apri()
  sito.svuota()
  await sito.pubblica4(2)
  await cerca(p)
  await expect(avviso(p)).toBeVisible()
  for (const testo of ['100%', '200%']) {
    await p.evaluate((t) => { document.documentElement.style.fontSize = t }, testo)
    for (const [width, height] of MISURE) {
      await p.setViewportSize({ width, height })
      await controllaAperta(p)
      const [riga, sotto] = await Promise.all(['.versione', '.congelatore'].map((s) => p.locator(s).evaluate((e) => { const { top, bottom } = e.getBoundingClientRect(); return { top, bottom } })))
      expect([riga?.top, Math.abs((riga?.bottom ?? 0) - (sotto?.top ?? 9)) < 1]).toEqual([0, true])
      await scatta(p, `${width}-versione-${testo.slice(0, -1)}`)
    }
  }
})
