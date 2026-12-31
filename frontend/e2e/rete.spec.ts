import { randomUUID } from 'node:crypto'
import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, riga, SUPABASE } from '../prove/locale.ts'
import { aggiungiGiorni, oggi } from '../src/dominio/date.ts'
import { apri, controllaAperta, MISURE, scatta } from './controlli.ts'

// Il sito qui risponde sempre: di aprire l'app senza rete si occupa versione.spec.ts, con il service worker. Qui manca al dispositivo e all'archivio.
const LATTE = riga({ nome: 'Latte intero', categoria: 'latte', scadenza: aggiungiGiorni(oggi(), 1), quantita: 2 })
async function dentro(page: Page) {
  const { db, sessione } = await dispositivo(await creaAccount())
  const latte = { ...LATTE, id: randomUUID() }
  await metti(db, [latte, riga({ nome: 'Uova', categoria: 'uova', scadenza: aggiungiGiorni(oggi(), 12) })])
  expect((await db.from('spesa').insert([{ id: randomUUID(), nome: 'Pane', comprata: false }, { id: randomUUID(), nome: 'Mele', comprata: true }])).error).toBeNull()
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('messa')) { localStorage.setItem('frigo4.sessione', s); sessionStorage.setItem('messa', '1') }
    Object.defineProperty(Navigator.prototype, 'onLine', { get: () => sessionStorage.getItem('senza') === null })
  }, JSON.stringify(sessione))
  return { db, latte }
}
async function senzaRete(page: Page, context: BrowserContext) {
  await context.route(`${SUPABASE}/**`, (r) => r.abort())
  await page.evaluate(() => { sessionStorage.setItem('senza', '1'); window.dispatchEvent(new Event('offline')) })
}
async function conRete(page: Page, context: BrowserContext) {
  await context.unroute(`${SUPABASE}/**`)
  await page.evaluate(() => { sessionStorage.removeItem('senza'); window.dispatchEvent(new Event('online')) })
}
const MOTIVO = 'Senza rete puoi solo guardare.'
const avviso = (page: Page) => page.getByRole('main').getByText(/^Senza rete puoi solo guardare\. Aggiornato (ieri )?alle \d\d:\d\d\.$/)
const latte = (page: Page) => page.getByRole('button', { name: /Latte intero/ })
const spento = (page: Page, nome: string) => expect(page.getByRole('button', { name: nome, exact: true })).toBeDisabled()
/** Le letture sono arrivate, quindi copiate: frigo e spesa. */
async function visti(page: Page) {
  await page.goto('#/spesa')
  await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeVisible()
  await page.goto('')
  await expect(latte(page)).toBeVisible()
}

test('riaperta senza rete: si vede tutto, con l\'ora, e non si modifica niente', async ({ page, context }) => {
  await dentro(page)
  await visti(page)
  await senzaRete(page, context)
  await page.reload()
  await expect(latte(page)).toBeVisible()
  await expect(avviso(page)).toBeVisible()
  await latte(page).click()
  await expect(page.getByRole('dialog').getByText(MOTIVO)).toBeVisible()
  for (const nome of ['Consumato', 'Buttato', 'Modifica']) await spento(page, nome)
  await page.getByRole('button', { name: 'Chiudi', exact: true }).click()
  await page.goto('#/spesa')
  await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Aggiungi alla spesa' })).not.toBeEditable()
  await spento(page, 'Togli le prese')
  await expect(avviso(page)).toBeVisible()
  await conRete(page, context)
  await expect(avviso(page)).toBeHidden()
  await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeEnabled()
})
test('anche con l\'accesso scaduto: si vede la copia, non la pagina Accedi', async ({ page, context }) => {
  await dentro(page)
  await visti(page)
  await senzaRete(page, context)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('frigo4.sessione') ?? '{}') as Record<string, unknown>
    localStorage.setItem('frigo4.sessione', JSON.stringify({ ...s, expires_at: 1 }))
  })
  await page.reload()
  await expect(latte(page)).toBeVisible()
  await expect(avviso(page)).toBeVisible()
  await page.waitForTimeout(3_000)
  await expect(latte(page)).toBeVisible()
  // "Esci" non aspetta che Supabase si arrenda.
  await page.getByRole('link', { name: 'Profilo' }).click()
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  const domanda = page.getByRole('dialog')
  await expect(domanda.getByText('Per rientrare serve la rete')).toBeVisible()
  await domanda.getByRole('button', { name: 'Esci', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Apri il tuo frigo' })).toBeVisible({ timeout: 4_000 })
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
test('la lista della spesa c\'è anche se non la si era mai aperta', async ({ page, context }) => {
  await dentro(page)
  await page.goto('')
  await expect(latte(page)).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('frigo4.copia.spesa'))).toContain('Pane')
  await senzaRete(page, context)
  await page.reload()
  await page.getByRole('link', { name: 'Spesa' }).click()
  await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeVisible()
})
test('accesso scaduto: tornata la rete si rinnova da solo e si può modificare', async ({ page, context }) => {
  test.slow()
  await dentro(page)
  await visti(page)
  await senzaRete(page, context)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('frigo4.sessione') ?? '{}') as Record<string, unknown>
    localStorage.setItem('frigo4.sessione', JSON.stringify({ ...s, expires_at: 1 }))
  })
  await page.reload()
  await expect(avviso(page)).toBeVisible()
  await page.waitForTimeout(35_000) // Supabase si arrende dopo circa 25 secondi.
  await conRete(page, context)
  await expect(avviso(page)).toBeHidden()
  await latte(page).click()
  await page.getByRole('button', { name: 'Consumato', exact: true }).click()
  await expect(page.locator('[data-messaggio]')).toContainText('Ripristina')
})
test('un altro account sullo stesso dispositivo non vede la copia del primo', async ({ page, context }) => {
  await dentro(page)
  await visti(page)
  const { sessione } = await dispositivo(await creaAccount())
  await page.evaluate((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  await senzaRete(page, context)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Non riesco ad aprire il frigo' })).toBeVisible()
  await expect(page.getByText('Latte intero')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((c) => c.startsWith('frigo4.copia.')))).toEqual([])
})
test('si riapre e la rete è lenta: si vede subito la copia, poi le novità', async ({ page, context }) => {
  const { db } = await dentro(page)
  await visti(page)
  await metti(db, [riga({ nome: 'Ricotta', categoria: 'ricotta', scadenza: aggiungiGiorni(oggi(), 3) })])
  await context.route(`${SUPABASE}/rest/**`, async (r) => { await new Promise((f) => setTimeout(f, 4_000)); await r.continue() })
  await page.reload()
  await expect(latte(page)).toBeVisible({ timeout: 2_000 })
  await expect(page.getByText(/^Aggiornato (ieri )?alle \d\d:\d\d\. Cerco le novità\.$/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Ricotta/ })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/Cerco le novità/)).toHaveCount(0)
})
test('la rete cade mentre si scrive un prodotto: niente si perde, e quando torna si salva', async ({ page, context }) => {
  await dentro(page)
  await page.goto('#/aggiungi/mano')
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Burro')
  await senzaRete(page, context)
  await expect(page.getByRole('dialog').getByText('Manca la rete: aspetta che torni.')).toBeVisible()
  await spento(page, 'Salva prodotto')
  await expect(page.getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Burro')
  await conRete(page, context)
  await expect(page.getByRole('button', { name: 'Salva prodotto', exact: true })).toBeEnabled()
  await expect(page.getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Burro')
})
test('ogni schermata senza rete, a tutte le misure', async ({ page, context }) => {
  test.setTimeout(180_000)
  const { latte: l } = await dentro(page)
  await visti(page)
  await senzaRete(page, context)
  for (const [nome, dove] of [['frigo', ''], ['prodotto', `prodotto/${l.id}`], ['modifica', `prodotto/${l.id}/modifica`], ['aggiungi', 'aggiungi'], ['mano', 'aggiungi/mano'], ['spesa', 'spesa'], ['ricetta', 'ricette/carbonara'], ['profilo', 'profilo'], ['categorie', 'profilo/categorie'], ['password', 'profilo/password'], ['elimina', 'profilo/elimina']] as const) {
    await apri(page, dove)
    for (const [width, height] of MISURE) {
      await page.setViewportSize({ width, height })
      await controllaAperta(page)
      await scatta(page, `${width}-rete-${nome}`)
    }
  }
})
