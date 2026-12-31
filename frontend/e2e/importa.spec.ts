import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, insieme, type Persona, SUPABASE } from '../prove/locale.ts'
import { accedi, premi, titolo } from './aiuti.ts'
import { controllaAperta, MISURE, scatta } from './controlli.ts'

const TIPI: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' }
const DOMANDA = 'Copi i prodotti della 3.1?'

/** La 3.1 vera in v3/, come sul sito. Fuori da questo computer si chiama solo il controllo anti-bot di prova: il suo archivio in rete è quello vero. */
async function conLa31(context: BrowserContext) {
  await context.route((u) => u.hostname !== '127.0.0.1' && u.hostname !== 'challenges.cloudflare.com', (r) => r.abort())
  await context.route('**/il-mio-frigo/v3/**', (r) => {
    const nome = new URL(r.request().url()).pathname.split('/v3/')[1] ?? '', file = join('../app', nome === '' ? 'index.html' : nome)
    return existsSync(file) && statSync(file).isFile() ? r.fulfill({ contentType: TIPI[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) }) : r.fulfill({ status: 404 })
  })
}
async function aggiungi31(page: Page, nome: string, scadenza: string) {
  await page.getByRole('button', { name: 'Aggiungi senza codice' }).click()
  await page.getByLabel('Nome del prodotto o codice a barre').fill(nome)
  await premi(page, 'Cerca')
  await page.getByLabel('Scadenza', { exact: true }).fill(scadenza)
  await premi(page, 'Aggiungi')
  await expect(page.locator('main')).toContainText(nome)
}
const salvati = (page: Page) => page.evaluate(() => localStorage.getItem('frigo-v1'))
const nelFrigo = async (p: Persona, tabella = 'articolo') => ((await (await dispositivo(p)).db.from(tabella).select('nome').order('nome').overrideTypes<{ nome: string }[], { merge: false }>()).data ?? []).map((a) => a.nome)
const metti31 = (page: Page, dati: object) => page.addInitScript((d) => { if (localStorage.getItem('frigo-v1') === null) localStorage.setItem('frigo-v1', d) }, JSON.stringify(dati))
const prodotto = (n: number, x: object = {}) => ({ id: `p${n}`, code: '', name: `Prodotto ${n}`, brand: 'Marca', img: '', food: 'altro', place: 'dispensa', qty: 1, exp: '2099-01-01', est: false, added: '2026-12-30', ...x })
const PIENO = { items: Array.from({ length: 12 }, (_, i) => prodotto(i)).concat(prodotto(99, { exp: '' })), shop: [{ id: 'a', name: 'Pane', done: false }], log: [{ id: 'm', name: 'Uova', food: 'uova', type: 'b', date: '2026-12-01' }], sync: { key: 'k' } }

test('ciò che si è messo nella 3.1 vera arriva nella 4.0; la 3.1 continua come prima; ripetere non raddoppia', async ({ page, context }) => {
  await conLa31(context)
  await page.goto('v3/')
  await aggiungi31(page, 'Latte di prova', '2099-01-05')
  await aggiungi31(page, 'Spaghetti di prova', '2099-02-05')
  await page.locator('#nav').getByText('Spesa').click()
  await page.getByPlaceholder(/Cosa manca/).fill('Detersivo')
  await premi(page, 'Aggiungi')
  const prima = await salvati(page), p = await creaAccount()

  await accedi(page, p)
  await titolo(page, DOMANDA)
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText(['2 prodotti', '1 voce di spesa'])
  await premi(page, 'Copia tutto')
  await titolo(page, 'Frigo')
  await expect(page.getByText('Copiati 2 prodotti e 1 voce di spesa')).toBeVisible()
  await expect(page.getByRole('button', { name: /Latte di prova/ })).toBeVisible()
  expect(await nelFrigo(p)).toEqual(['Latte di prova', 'Spaghetti di prova'])
  expect(await nelFrigo(p, 'spesa')).toEqual(['Detersivo'])
  expect(await salvati(page)).toBe(prima)

  // Riaprendo non si richiede. Da Profilo si può ripetere: arriva solo ciò che è nuovo.
  await page.reload()
  await titolo(page, 'Frigo')
  await page.goto('v3/')
  await expect(page.locator('main')).toContainText('Latte di prova')
  await aggiungi31(page, 'Burro di prova', '2099-03-05')
  await page.goto('#/profilo')
  await page.getByRole('link', { name: /Copia i prodotti della 3\.1/ }).click()
  await premi(page, 'Copia tutto')
  await expect(page.getByText('Copiato 1 prodotto', { exact: true })).toBeVisible()
  expect(await nelFrigo(p)).toEqual(['Burro di prova', 'Latte di prova', 'Spaghetti di prova'])
})
test('"Non ora": si entra e non si richiede più, nemmeno a chi entra dopo', async ({ page }) => {
  await metti31(page, PIENO)
  const p = await creaAccount()
  await accedi(page, p)
  await premi(page, 'Non ora')
  await titolo(page, 'Frigo')
  expect(await nelFrigo(p)).toEqual([])
  await page.goto('#/profilo')
  await premi(page, 'Esci')
  await titolo(page, 'Apri il tuo frigo')
  await accedi(page, await creaAccount())
  await titolo(page, 'Frigo')
})
test('due telefoni che dividevano il frigo nella 3.1 si ritrovano nella 4.0 senza doppioni', async ({ page, browser }) => {
  const anna = await creaAccount(), bruno = await creaAccount()
  const altra = await (await browser.newContext()).newPage()
  for (const [chi, dove] of [[anna, page], [bruno, altra]] as const) {
    await metti31(dove, PIENO)
    await accedi(dove, chi)
    await premi(dove, 'Copia tutto')
    await titolo(dove, 'Frigo')
  }
  const a = (await dispositivo(anna)).db, invito = (await a.rpc('crea_invito')).data as { codice: string }
  await altra.goto(`#/invito/${invito.codice}`)
  await premi(altra, 'Entra')
  await titolo(altra, 'Frigo')
  await expect.poll(async () => (await nelFrigo(anna)).length).toBe(12)
  expect(await nelFrigo(bruno, 'spesa')).toEqual(['Pane'])
})
test('nel frigo di un altro: i prodotti li vede anche lui', async ({ page }) => {
  const anna = await creaAccount(), bruno = await creaAccount()
  await insieme((await dispositivo(anna)).db, (await dispositivo(bruno)).db)
  await metti31(page, PIENO)
  await accedi(page, bruno)
  await premi(page, 'Copia tutto')
  await titolo(page, 'Frigo')
  expect(await nelFrigo(anna)).toHaveLength(12)
})
test('se la rete cade a metà lo dice; riprovando arriva tutto una volta', async ({ page }) => {
  await metti31(page, PIENO)
  const p = await creaAccount()
  await accedi(page, p)
  await titolo(page, DOMANDA)
  // La richiesta arriva al server, la risposta no: il caso peggiore per i doppioni.
  await page.route(`${SUPABASE}/rest/v1/rpc/copia_31`, async (r) => { await r.fetch(); await r.abort() }, { times: 1 })
  await premi(page, 'Copia tutto')
  await expect(page.getByRole('alert').filter({ hasText: 'Non riesco a collegarmi' })).toBeVisible()
  await premi(page, 'Copia tutto')
  await titolo(page, 'Frigo')
  await expect(page.getByText('Era già tutto copiato')).toBeVisible()
  expect(await nelFrigo(p)).toHaveLength(12)
})
test('la domanda a tutte le misure, anche con l\'errore, e la voce in Profilo', async ({ page }) => {
  await metti31(page, PIENO)
  const errori: string[] = []
  page.on('pageerror', (e) => errori.push(e.message))
  await accedi(page, await creaAccount())
  await titolo(page, DOMANDA)
  await page.route(`${SUPABASE}/rest/v1/rpc/copia_31`, (r) => r.fulfill({ status: 409, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'PT409', message: 'frigo_pieno', details: null, hint: null }) }))
  for (const [width, height] of MISURE) {
    await page.setViewportSize({ width, height })
    await controllaAperta(page)
    await scatta(page, `${width}-importa`)
  }
  await premi(page, 'Copia tutto')
  await expect(page.getByRole('alert').filter({ hasText: 'Insieme sarebbero troppi' })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 640 })
  await controllaAperta(page)
  await page.goto('#/profilo')
  await expect(page.getByRole('link', { name: /Copia i prodotti della 3\.1/ })).toContainText('12 prodotti e 1 voce di spesa')
  for (const [width, height] of MISURE) {
    await page.setViewportSize({ width, height })
    await controllaAperta(page)
    await scatta(page, `${width}-importa-profilo`)
  }
  expect(errori).toEqual([])
})
