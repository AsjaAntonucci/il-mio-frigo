import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, insieme, persona, SUPABASE } from '../prove/locale.ts'
import { controllaAperta, MISURE } from './controlli.ts'

async function dentro(page: Page, nomi: readonly string[] = []): Promise<SupabaseClient> {
  const { db, sessione } = await dispositivo(await creaAccount(persona('Anna')))
  for (const nome of nomi) expect((await db.from('spesa').insert({ id: randomUUID(), nome })).error).toBeNull()
  await page.addInitScript((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  return db
}
const stato = (page: Page) => page.locator('main header p').first()
const messaggio = (page: Page) => page.locator('[data-messaggio]')
const campo = (page: Page) => page.getByRole('textbox', { name: 'Aggiungi alla spesa' })
const scrivi = async (page: Page, nome: string) => { await campo(page).fill(nome); await campo(page).press('Enter') }
const voci = (page: Page) => page.getByRole('main').getByRole('checkbox')
const prese = (page: Page) => page.getByRole('region', { name: 'Prese' })

test('si scrive e si aggiunge; il cursore resta lì; un doppione no', async ({ page }) => {
  await dentro(page)
  await page.goto('#/spesa')
  await expect(page.getByRole('heading', { name: 'La lista è vuota' })).toBeVisible()
  await scrivi(page, 'pane')
  await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeVisible()
  await expect(campo(page)).toBeFocused()
  await expect(campo(page)).toHaveValue('')
  await scrivi(page, 'latte')
  await expect(stato(page)).toHaveText('2 cose da prendere')
  await scrivi(page, 'PANE')
  await expect(messaggio(page)).toHaveText('Pane è già in lista')
  await expect(voci(page)).toHaveCount(2)
  await page.reload()
  await expect(stato(page)).toHaveText('2 cose da prendere')
})
test('spuntata: scende tra le prese e il fuoco resta su di lei; "Togli le prese" e "Ripristina"', async ({ page }) => {
  const db = await dentro(page, ['Pane', 'Latte', 'Mele'])
  await page.goto('#/spesa')
  await page.getByRole('checkbox', { name: 'Latte' }).focus()
  await page.keyboard.press('Space')
  await expect(prese(page).getByRole('checkbox', { name: 'Latte' })).toBeChecked()
  await expect(prese(page).getByRole('checkbox', { name: 'Latte' })).toBeFocused()
  await expect(stato(page)).toHaveText('2 cose da prendere')
  await page.keyboard.press('Space')
  await expect(prese(page)).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Latte' })).toBeFocused()
  await page.getByText('Latte', { exact: true }).click()
  await page.getByText('Mele', { exact: true }).click()
  await expect(prese(page).getByRole('checkbox')).toHaveCount(2)
  await prese(page).getByRole('button', { name: 'Togli le prese' }).click()
  await expect(prese(page)).toHaveCount(0)
  await expect(messaggio(page)).toContainText('2 voci tolte')
  await messaggio(page).getByRole('button', { name: 'Ripristina' }).click()
  await expect(prese(page).getByRole('checkbox')).toHaveCount(2)
  await expect.poll(async () => (await db.from('spesa').select('nome').eq('comprata', true)).data?.length).toBe(2)
})
test('voci tolte e "Ripristina" senza rete: si può toccare di nuovo', async ({ page, context }) => {
  const db = await dentro(page, ['Pane', 'Latte'])
  await db.from('spesa').update({ comprata: true }).neq('nome', '')
  await page.goto('#/spesa')
  await prese(page).getByRole('button', { name: 'Togli le prese' }).click()
  await expect(messaggio(page)).toContainText('2 voci tolte')
  await context.route('**/rest/v1/spesa*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()))
  await messaggio(page).getByRole('button', { name: 'Ripristina' }).click()
  await expect(messaggio(page)).toContainText('Non riesco a collegarmi')
  await context.unroute('**/rest/v1/spesa*')
  await messaggio(page).getByRole('button', { name: 'Ripristina' }).click()
  await expect.poll(async () => (await db.from('spesa').select('nome')).data?.length).toBe(2)
  await expect(prese(page).getByRole('checkbox')).toHaveCount(2)
})
test('due persone: la voce di una arriva all\'altra tornando sull\'app', async ({ page }) => {
  const db = await dentro(page, ['Pane'])
  const bruno = (await dispositivo(await creaAccount(persona('Bruno')))).db
  await insieme(db, bruno)
  await page.goto('#/spesa')
  await expect(voci(page)).toHaveCount(1)
  await bruno.from('spesa').insert({ id: randomUUID(), nome: 'Uova' })
  const visibile = (si: boolean) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, value: v ? 'visible' : 'hidden' }); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })) }, si)
  await visibile(false)
  await visibile(true)
  await expect(page.getByRole('checkbox', { name: 'Uova' })).toBeVisible()
})
test('senza rete: ciò che si è scritto non si perde, la spunta torna indietro; senza lista c\'è "Riprova"', async ({ page, context }) => {
  await dentro(page, ['Pane'])
  await page.goto('#/spesa')
  await expect(voci(page)).toHaveCount(1)
  await context.route(`${SUPABASE}/rest/**`, (r) => r.abort())
  await scrivi(page, 'Latte')
  await expect(messaggio(page)).toContainText('Non riesco a collegarmi')
  await expect(campo(page)).toHaveValue('Latte')
  await expect(voci(page)).toHaveCount(1)
  await page.getByText('Pane', { exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Pane' })).not.toBeChecked()
  await expect(prese(page)).toHaveCount(0)
  await page.evaluate(() => { localStorage.removeItem('frigo4.copia.spesa') }) // Mai letti su questo dispositivo: con la copia si vedrebbero (rete.spec.ts).
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Non riesco a leggere la lista' })).toBeVisible()
  await context.unroute(`${SUPABASE}/rest/**`)
  await page.getByRole('button', { name: 'Riprova' }).click()
  await expect(voci(page)).toHaveCount(1)
})
test('300 voci: la lista è piena, e si legge a tutte le misure', async ({ page }) => {
  test.slow() // il controllo di accessibilità su 300 voci, in Firefox
  const db = await dentro(page)
  await db.from('spesa').insert(Array.from({ length: 300 }, (_, i) => ({ id: randomUUID(), nome: i === 0 ? 'W'.repeat(80) : i === 1 ? '<img src=x>' : `Voce ${i}`, comprata: i % 3 === 0 })))
  await page.goto('#/spesa')
  await expect(stato(page)).toHaveText('200 cose da prendere')
  await scrivi(page, 'Una di troppo')
  await expect(messaggio(page)).toHaveText('La lista è piena: al massimo 300 voci.')
  await expect(page.locator('main img')).toHaveCount(0)
  for (const [width, height] of MISURE) { await page.setViewportSize({ width, height }); await controllaAperta(page) }
})
test('piena, tutta presa e vuota: a tutte le misure', async ({ page }) => {
  const db = await dentro(page, ['Pane', 'Latte intero', 'Mele', 'Pomodori'])
  await db.from('spesa').insert({ id: randomUUID(), nome: 'Caffè macinato', comprata: true })
  for (const [nome, quante] of [['piena', 5], ['presa', 5], ['vuota', 0]] as const) {
    if (nome === 'presa') await db.from('spesa').update({ comprata: true }).neq('nome', '')
    if (nome === 'vuota') await db.from('spesa').delete().neq('nome', '')
    await page.goto('#/spesa')
    await page.reload()
    await expect(voci(page)).toHaveCount(quante)
    await expect(stato(page)).toHaveText(nome === 'piena' ? '4 cose da prendere' : nome === 'presa' ? 'Hai preso tutto' : 'Niente da prendere')
    for (const [width, height] of MISURE) {
      await page.setViewportSize({ width, height })
      await controllaAperta(page)
      await page.screenshot({ path: `test-results/viste/${width}-spesa-${nome}.png` })
    }
  }
})
