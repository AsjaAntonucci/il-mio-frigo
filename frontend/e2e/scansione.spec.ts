import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo } from '../prove/locale.ts'
import { controllaAperta, MISURE } from './controlli.ts'

const A = '8076800195057', B = '8001120000019'
const TROVATO = (codice: string) => ({ esito: 'trovato', prodotto: { nome: codice === A ? 'Spaghetti n.5' : 'Biscotti', marca: 'Barilla', categoria: 'spaghetti', formato: '500 g', posto: 'dispensa', fonte: 'openfoodfacts' } })

/** Fotocamera finta: un video vero, disegnato nella pagina. window.inquadra(codice) cambia ciò che si vede. */
function fotocameraFinta(guasto: string | null) {
  const w = window as unknown as { inquadra: (c: string | null) => void; tracce: MediaStreamTrack[]; vincoli: unknown[]; guasto: string | null; torcia: boolean }
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const PARI = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
  const R = (n: number) => (L[n] ?? '').replace(/./g, (c) => (c === '0' ? '1' : '0')), G = (n: number) => R(n).split('').reverse().join('')
  const barre = (c: string) => {
    const n = Array.from(c, Number), pari = PARI[n[0] ?? 0] ?? ''
    return '101' + n.slice(1, 7).map((x, i) => (pari[i] === 'L' ? L[x] : G(x))).join('') + '01010' + n.slice(7).map(R).join('') + '101'
  }
  let codice: string | null = null
  w.inquadra = (c) => { codice = c }
  w.tracce = []; w.vincoli = []; w.guasto = guasto; w.torcia = false
  navigator.mediaDevices.getUserMedia = (vincoli) => {
    w.vincoli.push(vincoli)
    if (w.guasto) return Promise.reject(new DOMException('', w.guasto))
    const tela = document.createElement('canvas'), penna = tela.getContext('2d')
    tela.width = 1280; tela.height = 720
    const disegna = () => {
      if (!penna) return
      penna.fillStyle = '#8a7f70'; penna.fillRect(0, 0, 1280, 720)
      if (!codice) return
      penna.fillStyle = '#fff'; penna.fillRect(440, 250, 400, 220)
      penna.fillStyle = '#000'
      Array.from(barre(codice)).forEach((b, i) => { if (b === '1') penna.fillRect(497 + i * 3, 280, 3, 150) })
    }
    disegna()
    const giro = setInterval(disegna, 50), video = tela.captureStream(20), traccia = video.getVideoTracks()[0]
    if (!traccia) return Promise.reject(new DOMException('', 'NotFoundError'))
    const ferma = traccia.stop.bind(traccia)
    traccia.stop = () => { clearInterval(giro); ferma() }
    traccia.getCapabilities = () => ({ torch: true }) as MediaTrackCapabilities
    traccia.applyConstraints = (v) => { const t = (v?.advanced?.[0] as { torch?: boolean } | undefined)?.torch; if (t !== undefined) w.torcia = t; return Promise.resolve() }
    w.tracce.push(traccia)
    return Promise.resolve(video)
  }
}
async function entra(page: Page, guasto: string | null = null) {
  const { db, sessione } = await dispositivo(await creaAccount())
  await page.addInitScript((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  await page.addInitScript(fotocameraFinta, guasto)
  await page.route('**/functions/v1/cerca-prodotto', (r) => r.fulfill({ json: TROVATO((r.request().postDataJSON() as { codice: string }).codice), headers: { 'Access-Control-Allow-Origin': '*' } }))
  return db
}
const inquadra = (page: Page, c: string | null) => page.evaluate((x) => { (window as unknown as { inquadra: (c: string | null) => void }).inquadra(x) }, c)
const accese = (page: Page) => page.evaluate(() => (window as unknown as { tracce: MediaStreamTrack[] }).tracce.filter((t) => t.readyState === 'live').length)
const finestra = (page: Page) => page.getByRole('dialog')
const stato = (page: Page) => page.getByRole('main').getByRole('status')

test('dal codice alla scheda, poi un altro; lo stesso prodotto rimasto davanti non si rilegge', async ({ page }) => {
  const errori: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()) })
  await entra(page)
  await page.goto('#/aggiungi')
  await expect(stato(page)).toHaveText('Inquadra il codice a barre')
  await inquadra(page, A)
  await expect(finestra(page).getByRole('heading', { name: 'Spaghetti n.5' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`#/aggiungi/codice/${A}$`))
  await finestra(page).getByRole('textbox', { name: 'Scadenza' }).pressSequentially('112031')
  await finestra(page).getByRole('button', { name: 'Salva prodotto' }).click()
  await finestra(page).getByRole('button', { name: 'Scansiona un altro' }).click()
  await expect(finestra(page)).toHaveCount(0)
  await page.waitForTimeout(1500)
  await expect(finestra(page)).toHaveCount(0)
  await inquadra(page, B)
  await expect(finestra(page).getByRole('heading', { name: 'Biscotti' })).toBeVisible()
  // Una fotocamera sola, accesa una volta.
  expect(await page.evaluate(() => (window as unknown as { tracce: unknown[] }).tracce.length)).toBe(1)
  expect(await page.evaluate(() => JSON.stringify((window as unknown as { vincoli: unknown[] }).vincoli[0]))).toContain('environment')
  expect(errori).toEqual([])
})
test('cifra di controllo sbagliata: non si apre niente', async ({ page }) => {
  await entra(page)
  await page.goto('#/aggiungi')
  await inquadra(page, '8076800195058')
  await page.waitForTimeout(1500)
  await expect(finestra(page)).toHaveCount(0)
  await inquadra(page, A)
  await expect(finestra(page)).toBeVisible()
})
for (const [guasto, titolo] of [['NotAllowedError', 'La fotocamera è bloccata'], ['NotFoundError', "Qui non c'è una fotocamera"], ['NotReadableError', 'La fotocamera non risponde']] as const) {
  test(`${guasto}: lo spiega, e si va avanti lo stesso`, async ({ page }) => {
    await entra(page, guasto)
    await page.goto('#/aggiungi')
    await expect(page.getByRole('heading', { name: titolo })).toBeVisible()
    await controllaAperta(page)
    await expect(page.getByRole('link', { name: 'Scrivi a mano' })).toBeVisible()
    if (guasto !== 'NotFoundError') {
      await page.evaluate(() => { (window as unknown as { guasto: null }).guasto = null })
      await page.getByRole('button', { name: 'Riprova' }).click()
      await inquadra(page, A)
    } else {
      await page.getByRole('textbox', { name: 'Numero sotto le barre' }).fill(A)
      await page.getByRole('button', { name: 'Cerca' }).click()
    }
    await expect(finestra(page).getByRole('heading', { name: 'Spaghetti n.5' })).toBeVisible()
  })
}
test('15 secondi senza leggere niente: si può scrivere il numero', async ({ page }) => {
  await page.clock.install()
  await entra(page)
  await page.goto('#/aggiungi')
  await expect(stato(page)).toHaveText('Inquadra il codice a barre')
  await expect(page.getByRole('textbox', { name: 'Numero sotto le barre' })).toHaveCount(0)
  await page.clock.fastForward(15_500)
  await expect(stato(page)).toHaveText('Non si legge? Scrivi il numero sotto le barre.')
  await controllaAperta(page)
  await page.getByRole('textbox', { name: 'Numero sotto le barre' }).fill(A)
  await page.getByRole('button', { name: 'Cerca' }).click()
  await expect(finestra(page).getByRole('heading', { name: 'Spaghetti n.5' })).toBeVisible()
})
test('lasciata la pagina, o con l\'app nascosta, la fotocamera è spenta', async ({ page }) => {
  await entra(page)
  await page.goto('#/aggiungi')
  await expect.poll(() => accese(page)).toBe(1)
  const visibile = (si: boolean) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') }); document.dispatchEvent(new Event('visibilitychange')) }, si)
  await visibile(false)
  await expect.poll(() => accese(page)).toBe(0)
  await visibile(true)
  await expect.poll(() => accese(page)).toBe(1)
  await page.getByRole('link', { name: 'Spesa' }).click()
  await expect.poll(() => accese(page)).toBe(0)
  // Uscendo prima che il permesso arrivi non resta accesa.
  await page.getByRole('link', { name: 'Aggiungi' }).click()
  await page.getByRole('link', { name: 'Spesa' }).click()
  await page.waitForTimeout(500)
  expect(await accese(page)).toBe(0)
})
test('torcia: si accende e si spegne', async ({ page }) => {
  await entra(page)
  await page.goto('#/aggiungi')
  const torcia = page.getByRole('button', { name: 'Torcia' })
  await torcia.click()
  await expect(torcia).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => (window as unknown as { torcia: boolean }).torcia)).toBe(true)
  await torcia.click()
  await expect(torcia).toHaveAttribute('aria-pressed', 'false')
})
test('il lettore si scarica solo in Aggiungi, e dal nostro sito', async ({ page }) => {
  const scaricati: string[] = []
  page.on('request', (r) => { if (r.url().endsWith('.wasm')) scaricati.push(new URL(r.url()).host) })
  await entra(page)
  await page.goto('')
  await expect(page.getByRole('heading', { name: 'Il frigo è vuoto' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(scaricati).toEqual([])
  await page.getByRole('link', { name: 'Aggiungi', exact: true }).click()
  await expect.poll(() => scaricati).toEqual(['127.0.0.1:4181'])
})
for (const [larga, alta] of MISURE) {
  test(`fotocamera a ${larga} px: codice letto`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: alta })
    await entra(page)
    await page.goto('#/aggiungi')
    await expect(stato(page)).toHaveText('Inquadra il codice a barre')
    await controllaAperta(page)
    await page.screenshot({ path: `test-results/viste/${larga}-fotocamera.png` })
    await inquadra(page, A)
    await expect(finestra(page).getByRole('heading', { name: 'Spaghetti n.5' })).toBeVisible()
  })
}
