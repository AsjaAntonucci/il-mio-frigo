import { expect, type Page, test } from '@playwright/test'
import { apri, controllaAperta, controllaVista, MISURE, scatta } from './controlli.ts'

const CON_BARRA = ['ricette', 'ricette/crea', 'aggiungi', 'spesa', 'profilo/pulsanti', 'profilo/errore', 'profilo/senza-rete']
const SCHERMATE = ['', ...CON_BARRA, 'profilo', 'profilo/estremi', 'profilo/caricamento', 'prodotto/Uova-3', 'prodotto/Mozzarella--2']
const COLORI = { conferma: 'rgb(31, 122, 69)', modifica: 'rgb(29, 95, 140)', elimina: 'rgb(163, 33, 26)', annulla: 'rgb(255, 255, 255)', neutro: 'rgb(255, 255, 255)' } as Record<string, string>

/** Angolo in basso a destra dell'ultimo pulsante, misurato dai bordi dello schermo. */
const angolo = (page: Page) => page.evaluate(() => {
  const r = Array.from(document.querySelectorAll('[data-barra] [data-tipo]')).at(-1)?.getBoundingClientRect()
  return r ? [Math.round(r.right), Math.round(window.innerHeight - r.bottom)].join() : 'manca'
})

for (const [width, height] of MISURE) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height } })

    for (const s of SCHERMATE) {
      test(`#/${s}: niente scorrimento laterale, aree da toccare, accessibilità`, async ({ page }) => {
        await controllaVista(page, s, `${width}-${s.replaceAll('/', '_') || 'frigo'}`)
      })
    }

    test("l'ultimo pulsante sta sempre nello stesso punto, anche scorrendo", async ({ page }) => {
      const posti: Record<string, string> = {}
      for (const s of CON_BARRA) {
        await apri(page, s)
        posti[s] = await angolo(page)
        await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight) })
        expect(await angolo(page), s).toBe(posti[s])
        const r = await page.locator('[data-barra]').evaluate((e) => e.getBoundingClientRect().bottom)
        expect(r).toBeLessThanOrEqual(height)
      }
      const { 'ricette/crea': modulo, ...altre } = posti
      expect(new Set(Object.values(altre)).size, JSON.stringify(posti)).toBe(1)
      // Su telefono il modulo non ha il menu: la barra scende al suo posto, alla stessa distanza dal bordo destro.
      if (width >= 768) expect(modulo).toBe(altre['ricette'])
      else expect(modulo?.split(',')[0]).toBe(altre['ricette']?.split(',')[0])
    })
  })
}

test('ogni tipo di pulsante ha il suo colore, uguale in ogni schermata', async ({ page }) => {
  const visti = new Set<string>()
  for (const s of CON_BARRA) {
    await apri(page, s)
    if (s === 'ricette/crea') await page.getByRole('checkbox', { name: /Uova/ }).check()
    for (const [tipo, colore, testo] of await page.locator('[data-tipo]').evaluateAll((l) => l.map((e) => [e.getAttribute('data-tipo') ?? '', getComputedStyle(e).backgroundColor, getComputedStyle(e).color] as const))) {
      visti.add(tipo)
      expect(colore, `${s} ${tipo}`).toBe(COLORI[tipo])
      if (tipo === 'annulla') expect(testo).toBe(COLORI['elimina'])
    }
  }
  expect(Array.from(visti).sort()).toEqual(Object.keys(COLORI).sort())
})
test('nei moduli su telefono il menu si nasconde, "Annulla" lo riporta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apri(page, 'ricette/crea')
  await expect(page.getByRole('navigation')).toBeHidden()
  await page.getByRole('link', { name: 'Annulla' }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
})
test('da tastiera ciò che ha il fuoco non resta nascosto sotto la barra', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 })
  await apri(page, 'ricette/crea')
  for (const c of (await page.getByRole('checkbox').all()).slice(1)) {
    await page.keyboard.press('Tab')
    await expect(c).toBeFocused()
    const [sotto, barra] = await Promise.all([c.evaluate((e) => e.getBoundingClientRect().bottom), page.locator('[data-barra]').evaluate((e) => e.getBoundingClientRect().top)])
    expect(sotto).toBeLessThanOrEqual(barra)
  }
})
const DIALOGO = (page: Page) => page.getByRole('dialog')
test('finestra: a tutte le misure, con la schermata sopra e il messaggio', async ({ page }) => {
  const errori: string[] = []
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errori.push(m.text()) })
  for (const [width, height] of MISURE) {
    await page.setViewportSize({ width, height })
    await apri(page, 'profilo/finestra')
    await expect(DIALOGO(page)).toBeVisible()
    await controllaAperta(page)
    await scatta(page, `${width}-finestra`)
    const r = await DIALOGO(page).evaluate((e) => { const b = e.getBoundingClientRect(); return { sopra: b.top, sotto: Math.round(window.innerHeight - b.bottom), larga: b.width } })
    if (width < 768) expect([r.sotto, r.larga, r.sopra >= 28]).toEqual([0, width, true])
    else expect([r.larga, Math.abs(r.sopra - r.sotto) <= 1]).toEqual([540, true])
    await page.getByRole('button', { name: 'Cambia categoria' }).click()
    await controllaAperta(page)
    await page.getByRole('button', { name: 'Indietro' }).click()
    await page.getByRole('button', { name: 'Salva' }).click()
    await expect(DIALOGO(page)).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveText('Latte salvatoRipristina')
    await controllaAperta(page)
    await scatta(page, `${width}-messaggio`)
    await page.getByRole('button', { name: 'Ripristina' }).click()
  }
  expect(errori).toEqual([])
})
test('finestra: testo al 200% a 390 px, "Salva" si raggiunge e non copre i campi', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apri(page, 'profilo/finestra')
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  await page.getByLabel('Formato').focus()
  const [campo, barra] = await Promise.all([page.getByLabel('Formato').boundingBox(), page.locator('dialog [data-barra]').boundingBox()])
  expect((campo?.y ?? 0) + (campo?.height ?? 999)).toBeLessThanOrEqual(barra?.y ?? 0)
  await controllaAperta(page)
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(DIALOGO(page)).toHaveCount(0)
})
test('finestra: Esc torna indietro di una schermata, poi chiude; toccare fuori non chiude', async ({ page }) => {
  await apri(page, 'profilo/finestra')
  await page.getByLabel('Nome').fill('Latte')
  await page.getByRole('button', { name: 'Cambia categoria' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Nome')).toHaveValue('Latte')
  await expect(page.getByRole('button', { name: 'Cambia categoria' })).toBeFocused()
  await page.mouse.click(5, 5)
  await expect(DIALOGO(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(DIALOGO(page)).toHaveCount(0)
})
test('con "riduci movimento" la finestra non si sposta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const vero = Reflect.get(Element.prototype, 'animate') as (this: Element, ...dati: Parameters<Element['animate']>) => Animation, visti: string[] = []
    Object.assign(window, { visti })
    Element.prototype.animate = function (this: Element, passi, opzioni) { visti.push(JSON.stringify(passi)); return vero.call(this, passi, opzioni) }
  })
  await apri(page, 'profilo/finestra')
  await page.getByRole('button', { name: 'Cambia categoria' }).click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(DIALOGO(page)).toHaveCount(0)
  const visti = await page.evaluate(() => (window as unknown as { visti: string[] }).visti)
  expect(visti.length).toBeGreaterThan(2)
  expect(visti.filter((v) => v.includes('transform'))).toEqual([])
})
/** Quanti prodotti si stanno spostando sul ripiano. */
const inMoto = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll('.merce > li')).filter((e) => e.getAnimations().length > 0).length)
const scegli = (page: Page, nome: string) => page.getByRole('radio', { name: nome }).evaluate((e: HTMLInputElement) => { e.click() })
test('filtrando, chi resta scorre al posto nuovo', async ({ page }) => {
  await apri(page, '')
  expect(await inMoto(page)).toBe(0)
  await scegli(page, 'Dispensa')
  await expect(page.locator('.merce > li')).toHaveCount(2)
  await page.waitForTimeout(600)
  // Al rallentatore, per fare in tempo a contarli.
  await page.evaluate('{ const v = Element.prototype.animate; Element.prototype.animate = function (...a) { const x = v.apply(this, a); x.playbackRate = 0.1; return x } }')
  await scegli(page, 'Tutto')
  await expect(page.locator('.merce > li')).toHaveCount(13)
  expect(await inMoto(page)).toBe(2) // i due che c'erano già; gli altri si posano dall'alto
  expect(await page.locator('.merce svg').evaluateAll((l) => l.filter((e) => e.getAnimations().length > 0).length)).toBe(11)
})
test('oltre 60 prodotti, o con "riduci movimento", nessuno scorre', async ({ page }) => {
  await apri(page, 'profilo/estremi')
  await scegli(page, 'Dispensa')
  expect(await inMoto(page)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await apri(page, '')
  await scegli(page, 'Freezer')
  await expect(page.locator('.merce > li')).toHaveCount(1)
  await scegli(page, 'Tutto')
  expect(await inMoto(page)).toBe(0)
})
test('il prodotto si apre sopra il ripiano: la sua icona ci arriva volando, e chiudendo il fuoco torna su di lui', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await apri(page, '')
  await page.evaluate(() => { new MutationObserver((r) => { if (r.some((x) => Array.from(x.addedNodes).some((n) => n instanceof Element && n.matches('.volo')))) document.documentElement.dataset['volo'] = 'si' }).observe(document.body, { childList: true }) })
  await page.getByRole('button', { name: /Uova/ }).click()
  await expect(DIALOGO(page).getByRole('heading', { level: 2, name: 'Uova' })).toBeFocused()
  expect(await page.locator('html').getAttribute('data-volo')).toBe('si')
  await expect(page.locator('.volo')).toHaveCount(0)
  await expect(DIALOGO(page).locator('.vetrina svg')).toBeVisible()
  await expect(DIALOGO(page)).toContainText('2 gennaio 2027')
  await DIALOGO(page).getByRole('button', { name: 'Chiudi' }).click()
  await expect(DIALOGO(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Uova/ })).toBeFocused()
})
test('senza il file dei disegni si legge tutto e nulla si sposta', async ({ page, context }) => {
  const errori: string[] = []
  page.on('pageerror', (e) => errori.push(e.message))
  const primo = page.locator('main li').first()
  await context.route('**/componi-*.js', (r) => r.abort())
  await apri(page, '')
  await expect(primo).toContainText('Mozzarella')
  await expect(primo).toContainText('Scaduto')
  await expect(primo.locator('svg > *')).toHaveCount(0)
  const senza = await primo.boundingBox()
  await context.unroute('**/componi-*.js')
  await page.reload()
  await expect(primo.locator('svg > *').first()).toBeAttached()
  expect(await primo.boundingBox()).toEqual(senza)
  expect(errori).toEqual([])
})
test("l'app vera non contiene il campionario", async () => {
  const { existsSync, readdirSync, readFileSync } = await import('node:fs')
  test.skip(!existsSync('dist/assets'), 'serve npm run build')
  for (const f of readdirSync('dist/assets').filter((n) => n.endsWith('.js'))) expect(readFileSync(`dist/assets/${f}`, 'utf8')).not.toContain('Vallelata')
})
