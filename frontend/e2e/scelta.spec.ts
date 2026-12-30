import { expect, type Page, test } from '@playwright/test'
import { apri, controllaAperta, MISURE } from './controlli.ts'

const finestra = (page: Page) => page.getByRole('dialog')
const apriElenco = async (page: Page) => {
  await apri(page, 'profilo/categoria')
  await finestra(page).getByRole('button', { name: /^Categoria/ }).click()
  await expect(finestra(page).getByRole('listbox')).toBeVisible()
}
for (const [larga, alta] of MISURE) {
  test(`scelta della categoria e categoria nuova a ${larga} px`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: alta })
    await apri(page, 'profilo/categoria')
    // Freccia a 16 px dal bordo destro.
    expect(await page.locator('.tendina').evaluate((e) => Math.round(e.getBoundingClientRect().right - (e.querySelector('.freccia')?.getBoundingClientRect().right ?? 0)))).toBe(16)
    await apriElenco(page)
    await controllaAperta(page)
    await page.screenshot({ path: `test-results/viste/${larga}-categorie.png` })
    await finestra(page).getByRole('searchbox').fill('zzz')
    await controllaAperta(page)
    await finestra(page).getByRole('button', { name: 'Crea «zzz»' }).click()
    await controllaAperta(page)
    await page.screenshot({ path: `test-results/viste/${larga}-categoria-nuova.png` })
  })
}
test('da tastiera: frecce, Inizio e Fine si muovono tra le caselle come si vedono', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apriElenco(page)
  const qui = () => page.evaluate(() => { const r = document.activeElement?.getBoundingClientRect(); return { nome: document.activeElement?.textContent ?? '', x: Math.round(r?.x ?? 0), y: Math.round(r?.y ?? 0), dentro: (r?.top ?? -1) >= 0 && (r?.bottom ?? 9999) <= innerHeight } })
  await finestra(page).getByRole('option').first().focus()
  const a = await qui()
  await page.keyboard.press('ArrowRight')
  const b = await qui()
  expect([b.y, b.x > a.x]).toEqual([a.y, true])
  await page.keyboard.press('ArrowDown')
  const c = await qui()
  expect([Math.abs(c.x - b.x) <= 1, c.y > b.y, c.nome !== b.nome]).toEqual([true, true, true])
  await page.keyboard.press('ArrowUp')
  expect((await qui()).nome).toBe(b.nome)
  await page.keyboard.press('End')
  await expect.poll(qui).toMatchObject({ nome: 'Altro', dentro: true })
  await page.keyboard.press('Home')
  expect((await qui()).nome).toBe('Prosciutto cotto')
  // Tab esce dall'elenco invece di passare per quattrocento caselle.
  await page.keyboard.press('Tab')
  await expect(finestra(page).getByRole('button', { name: 'Indietro' })).toBeFocused()
})
test('si salta a un reparto e la sua prima categoria si vede sotto la testata', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apriElenco(page)
  const salti = finestra(page).getByRole('group', { name: 'Vai al reparto' }).getByRole('button')
  const nome = await salti.nth(12).textContent() ?? ''
  await salti.nth(12).click()
  const titolo = finestra(page).getByRole('listbox').getByText(nome, { exact: true }).first()
  await expect(titolo).toBeInViewport()
  const [alto, testata] = await Promise.all([titolo.evaluate((e) => e.getBoundingClientRect().top), page.locator('.vista-testa').evaluate((e) => e.getBoundingClientRect().bottom)])
  expect(alto).toBeGreaterThanOrEqual(testata - 1)
})
test('testo al 200%: elenco e categoria nuova restano usabili', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apriElenco(page)
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  await controllaAperta(page)
  expect(await finestra(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
})
for (const [larga, alta] of MISURE) {
  test(`scadenza a ${larga} px: vuota, scritta, sbagliata`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: alta })
    await apri(page, 'profilo/scadenza')
    await controllaAperta(page)
    const campo = finestra(page).getByRole('textbox', { name: 'Scadenza' })
    await campo.pressSequentially('112028')
    await expect(campo).toHaveValue('11/2028')
    await expect(finestra(page)).toContainText('Fine mese: 30 novembre 2028')
    await page.screenshot({ path: `test-results/viste/${larga}-scadenza.png` })
    await campo.fill('')
    await campo.pressSequentially('310227')
    await expect(finestra(page)).toContainText('Questa data non esiste. Ricontrolla i numeri.')
    await controllaAperta(page)
    // La cifra in mezzo si corregge senza che il cursore scappi in fondo.
    await campo.evaluate((e: HTMLInputElement) => { e.setSelectionRange(3, 5) })
    await page.keyboard.type('01')
    await expect(campo).toHaveValue('31/01/27')
    expect(await campo.evaluate((e: HTMLInputElement) => e.selectionStart)).toBe(5)
  })
}
test('testo al 200%: la data si legge tutta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apri(page, 'profilo/scadenza')
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  const campo = finestra(page).getByRole('textbox', { name: 'Scadenza' })
  await campo.pressSequentially('31122027')
  expect(await campo.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  await controllaAperta(page)
})
