import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, persona, riga, SUPABASE } from '../prove/locale.ts'
import { controllaAperta, MISURE, scatta } from './controlli.ts'

async function dentro(page: Page): Promise<SupabaseClient> {
  const { db, sessione } = await dispositivo(await creaAccount(persona('Anna')))
  await page.addInitScript((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  return db
}
async function segna(db: SupabaseClient, categoria: string, esito: string, quanti: number) {
  const r = riga({ nome: categoria, categoria, quantita: quanti, scadenza: '2099-01-01' })
  await metti(db, [r])
  const { data } = await db.from('articolo').select('id').eq('nome', categoria).limit(1).single<{ id: string }>()
  expect((await db.rpc('registra_esito', { p_id: randomUUID(), p_articolo: data?.id, p_esito: esito, p_quantita: quanti })).error).toBeNull()
}
const sprechi = (page: Page) => page.getByRole('region', { name: 'Prodotti buttati' })

test('niente ancora, poi il conto del mese e ciò che si butta di più, a tutte le misure', async ({ page }) => {
  const db = await dentro(page)
  await page.goto('#/profilo')
  await expect(sprechi(page)).toContainText('Ancora niente da mostrare')
  await controllaAperta(page)
  await segna(db, 'insalata', 'buttato', 4)
  await segna(db, 'latte', 'buttato', 1)
  await segna(db, 'uova', 'consumato', 6)
  await page.getByRole('link', { name: 'Frigo' }).click()
  await page.getByRole('link', { name: 'Profilo' }).click()
  await expect(sprechi(page).getByRole('status')).toHaveText(/: 5 buttati, 6 consumati$/)
  await expect(sprechi(page).getByRole('listitem').filter({ hasText: 'Insalata' })).toContainText('4 pezzi')
  await expect(sprechi(page).getByRole('button')).toHaveCount(6)
  for (const [width, height] of MISURE) {
    await page.setViewportSize({ width, height })
    await controllaAperta(page)
    await page.screenshot({ path: `test-results/viste/${width}-profilo-sprechi.png`, fullPage: true })
  }
})
test('senza rete il resto del profilo c\'è, e gli sprechi si possono riprovare', async ({ page, context }) => {
  await dentro(page)
  await context.route(`${SUPABASE}/rest/v1/movimento**`, (r) => r.abort())
  await page.goto('#/profilo')
  await expect(sprechi(page)).toContainText('Non riesco a collegarmi')
  await context.unroute(`${SUPABASE}/rest/v1/movimento**`)
  await sprechi(page).getByRole('button', { name: 'Riprova' }).click()
  await expect(sprechi(page)).toContainText('Ancora niente da mostrare')
})
test('fonti e licenze: chi ha i dati, e i testi completi', async ({ page }) => {
  await dentro(page)
  await page.goto('#/profilo')
  // Finché arrivano i dati le voci si spostano: un clic in quel momento va a vuoto.
  await expect(sprechi(page)).toContainText('Ancora niente da mostrare')
  await page.getByRole('link', { name: 'Fonti e licenze' }).click()
  await expect(page.getByRole('main').getByRole('link', { name: 'Open Food Facts' })).toHaveAttribute('href', 'https://world.openfoodfacts.org')
  for (const [width, height] of MISURE) { await page.setViewportSize({ width, height }); await controllaAperta(page) }
  const testo = await (await page.request.get(await page.getByRole('link', { name: 'Testi delle licenze' }).evaluate((a: HTMLAnchorElement) => a.href))).text()
  for (const chi of ['react ', 'react-router ', '@supabase/supabase-js', '@tanstack/react-query', 'zxing-wasm', 'ZXing-C++', 'tailwindcss', 'SIL OPEN FONT LICENSE', 'Apache License', 'Permission is hereby granted']) expect(testo).toContain(chi)
})
test('privacy: dal profilo, e prima di creare l\'account senza perdere ciò che si è scritto', async ({ page, context }) => {
  await page.goto('#/iscriviti')
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Anna')
  const [altra] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: 'Come usiamo i tuoi dati' }).click()])
  await expect(altra.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
  for (const [width, height] of MISURE) { await altra.setViewportSize({ width, height }); await controllaAperta(altra); await scatta(altra, `${width}-privacy-fuori`) }
  await altra.close()
  await expect(page.getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Anna')
  await controllaAperta(page)
  await dentro(page)
  await page.reload()
  await page.getByRole('link', { name: 'Profilo' }).click()
  await expect(sprechi(page)).toContainText('Ancora niente da mostrare')
  await page.getByRole('link', { name: /^Privacy/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'frigo@example.com' })).toHaveAttribute('href', 'mailto:frigo@example.com')
  for (const [width, height] of MISURE) { await page.setViewportSize({ width, height }); await controllaAperta(page); await scatta(page, `${width}-privacy`) }
})
