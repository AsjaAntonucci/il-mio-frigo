import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, type Riga, riga, SUPABASE } from '../prove/locale.ts'
import { controllaAperta, MISURE } from './controlli.ts'

const tra = (giorni: number) => { const d = new Date(); d.setDate(d.getDate() + giorni); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const p = (nome: string, categoria: string, giorni: number) => riga({ nome, categoria, scadenza: tra(giorni) })
const FRIGO = () => [p('Uova', 'uova', 5), p('Zucchine', 'zucchine', 1), p('Spaghetti', 'spaghetti', 300), p('Petto di pollo', 'pollo', -1), p('Peperoni', 'peperoni', 6)]
async function dentro(page: Page, prodotti: readonly Riga[]): Promise<SupabaseClient> {
  const { db, sessione } = await dispositivo(await creaAccount())
  if (prodotti.length > 0) await metti(db, prodotti)
  await page.addInitScript((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  return db
}
const elenco = (page: Page) => page.getByRole('main').getByRole('listitem').getByRole('link')
const bottone = (page: Page) => page.getByRole('main').getByRole('button', { name: /Metti nella spesa/ })
const nelFrigo = (page: Page, nome: string) => page.getByRole('region', { name: 'Nel tuo frigo' }).getByRole('listitem').filter({ hasText: nome })
const spesa = async (db: SupabaseClient) => ((await db.from('spesa').select('nome, categoria').order('nome')).data ?? []).map((v) => `${String(v.nome)}/${String(v.categoria)}`)

test('prima quella che salva ciò che scade; lo scaduto non conta', async ({ page }) => {
  await dentro(page, FRIGO())
  await page.goto('#/ricette')
  await expect(elenco(page).first()).toContainText('Frittata di zucchine')
  await expect(elenco(page).first()).toContainText('Hai tutto')
  await expect(elenco(page).filter({ hasText: 'Pollo con peperoni' })).toContainText('Ti manca: pollo')
  await elenco(page).filter({ hasText: 'Peperonata' }).click()
  await expect(page).toHaveURL(/#\/ricette\/peperonata$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Peperonata')
  await expect(page.getByRole('main')).toContainText('40 minuti')
  await expect(page.getByRole('main')).toContainText('Stufa le cipolle 10 minuti.')
  await page.getByRole('link', { name: 'Torna alle ricette' }).click()
  await expect(elenco(page).first()).toBeVisible()
})
test('"Metti nella spesa" aggiunge ciò che manca, senza ripetere ciò che c\'è già', async ({ page }) => {
  const db = await dentro(page, FRIGO())
  await db.from('spesa').insert({ id: randomUUID(), nome: 'Cipolle rosse', categoria: 'cipollarossa' })
  await page.goto('#/ricette/peperonata')
  await expect(nelFrigo(page, 'Cipolle')).toContainText('È nella spesa')
  await expect(nelFrigo(page, 'Passata di pomodoro')).toContainText("Non ce l'hai")
  await bottone(page).click()
  await expect(page.locator('[data-messaggio]')).toHaveText('Passata di pomodoro: nella spesa')
  await expect(nelFrigo(page, 'Passata di pomodoro')).toContainText('È nella spesa')
  await expect(bottone(page)).toHaveCount(0)
  await expect.poll(() => spesa(db)).toEqual(['Cipolle rosse/cipollarossa', 'Passata di pomodoro/passata'])
})
test('senza rete non la mette, e lo dice', async ({ page, context }) => {
  await dentro(page, FRIGO())
  await page.goto('#/ricette/carbonara')
  await expect(bottone(page)).toBeVisible()
  await context.route(`${SUPABASE}/rest/**`, (r) => r.abort())
  await bottone(page).click()
  await expect(page.locator('[data-messaggio]')).toContainText('Non riesco a collegarmi')
  await expect(bottone(page)).toBeVisible()
})
test('frigo vuoto, ricetta che non c\'è', async ({ page }) => {
  await dentro(page, [])
  await page.goto('#/ricette')
  await expect(page.getByRole('heading', { name: 'Ancora niente da cucinare' })).toBeVisible()
  await controllaAperta(page)
  await page.goto('#/ricette/inventata')
  await expect(page.getByRole('heading', { name: 'Ricetta non trovata' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Tutte le ricette' }).click()
  await expect(page).toHaveURL(/#\/ricette$/)
})
test('elenco e pagina a tutte le misure', async ({ page }) => {
  await dentro(page, FRIGO())
  for (const [nome, indirizzo] of [['ricette', '#/ricette'], ['ricetta', '#/ricette/peperonata']] as const) {
    await page.goto(indirizzo)
    await expect(page.getByRole('main')).toContainText(nome === 'ricette' ? 'Frittata di zucchine' : 'Peperoni')
    for (const [width, height] of MISURE) {
      await page.setViewportSize({ width, height })
      await controllaAperta(page)
      await page.screenshot({ path: `test-results/viste/${width}-${nome}.png`, fullPage: nome === 'ricetta' })
    }
  }
})
