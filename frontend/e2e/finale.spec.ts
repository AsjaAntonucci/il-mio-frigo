import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, riga } from '../prove/locale.ts'
import { aggiungiGiorni, oggi } from '../src/dominio/date.ts'
import { RICETTE } from '../src/dominio/ricette.ts'
import { scriviScadenza } from '../src/dominio/scadenza.ts'
import { apri, controllaAperta, MISURE } from './controlli.ts'

const FUORI = ['accedi', 'iscriviti', 'recupera', 'conferma', 'nuova-password']
const tra = (n: number) => aggiungiGiorni(oggi(), n)
async function dentro(page: Page): Promise<string[]> {
  const { db, sessione } = await dispositivo(await creaAccount())
  const latte = riga({ nome: 'Latte intero', marca: 'Granarolo', categoria: 'latte', scadenza: tra(1), quantita: 2 })
  await metti(db, [latte, riga({ nome: 'Mozzarella', categoria: 'mozzarella', scadenza: tra(-2) }), riga({ nome: 'Uova', categoria: 'uova', scadenza: tra(12), quantita: 6 }), riga({ nome: 'Preparato per risotto ai funghi porcini e tartufo', categoria: 'riso', scadenza: tra(300), posto: 'dispensa' })])
  expect((await db.from('spesa').insert([{ id: crypto.randomUUID(), nome: 'Pane', categoria: 'pane', comprata: false }, { id: crypto.randomUUID(), nome: 'Mele', categoria: 'mele', comprata: true }])).error).toBeNull()
  expect((await db.rpc('registra_esito', { p_id: crypto.randomUUID(), p_articolo: latte.id, p_esito: 'buttato', p_quantita: 1 })).error).toBeNull()
  await page.addInitScript((s) => { if (!sessionStorage.getItem('messa')) { localStorage.setItem('frigo4.sessione', s); sessionStorage.setItem('messa', '1') } }, JSON.stringify(sessione))
  return ['', `prodotto/${latte.id}`, `prodotto/${latte.id}/modifica`, 'ricette', `ricette/${RICETTE[0]?.id ?? ''}`, 'aggiungi', 'aggiungi/mano', 'spesa', 'profilo', 'profilo/categorie', 'profilo/licenze', 'profilo/password', 'profilo/elimina']
}
/** Finché ciò che si aspetta dal server non c'è, si guarderebbe solo "Un momento". */
const pronta = async (page: Page) => { await expect(page.getByText(/^Un momento\.?$/)).toHaveCount(0); await expect(page.getByRole('dialog').getByText('Apro')).toHaveCount(0) }

test('ogni schermata a ogni misura, senza errori nella console', async ({ page }) => {
  test.setTimeout(180_000)
  const errori: string[] = []
  page.on('pageerror', (e) => errori.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/cloudflare|turnstile/i.test(m.text() + m.location().url)) errori.push(m.text()) })
  for (const schermata of await dentro(page)) {
    await test.step(schermata || 'frigo', async () => {
      await apri(page, schermata)
      await pronta(page)
      for (const [width, height] of MISURE) { await page.setViewportSize({ width, height }); await controllaAperta(page) }
    })
  }
  expect(errori).toEqual([])
})
test('il testo grande scelto nel telefono ingrandisce tutta l\'app, non solo alcune scritte', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Lo si può fingere solo in Chromium')
  test.setTimeout(180_000)
  const schermate = await dentro(page)
  await (await page.context().newCDPSession(page)).send('Emulation.setEmulatedOSTextScale', { scale: 2 })
  for (const schermata of schermate) {
    await test.step(schermata || 'frigo', async () => {
      await apri(page, schermata)
      await pronta(page)
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px')
      for (const [width, height] of MISURE) { await page.setViewportSize({ width, height }); await controllaAperta(page) }
    })
  }
})
for (const width of [320, 390, 768, 1280]) {
  test(`testo al 200% a ${width} px: niente esce di lato e ogni comando si raggiunge`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 844 })
    const dopo = await dentro(page)
    const controlla = (schermata: string) => test.step(schermata || 'frigo', async () => {
      await apri(page, schermata)
      await pronta(page)
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await controllaAperta(page)
      const coperti = await page.evaluate(async () => {
        const via: string[] = []
        const vive = Array.from(document.querySelectorAll<HTMLElement>('main :is(a, button, input), dialog :is(a, button, input), form :is(a, button, input)'))
        for (const e of vive) {
          if (!e.checkVisibility() || e.closest('[aria-hidden=true], [inert]') || (document.querySelector('dialog[open]') && !e.closest('dialog'))) continue
          e.scrollIntoView({ block: 'center', behavior: 'instant' })
          await new Promise(requestAnimationFrame)
          // Una voce più alta dello schermo si tocca nella parte che si vede.
          const r = e.getBoundingClientRect(), y = r.y + Math.min(r.height / 2, 20), sopra = document.elementFromPoint(r.x + r.width / 2, y < 0 ? innerHeight / 2 : y)
          if (!sopra || !(e.contains(sopra) || sopra.contains(e) || e.closest('label')?.contains(sopra))) via.push(e.textContent || e.getAttribute('aria-label') || e.outerHTML.slice(0, 90))
        }
        return via
      })
      expect(coperti).toEqual([])
      await page.screenshot({ path: `test-results/viste/${width}-200-${schermata.replace(/\/.*-.*\/?/, '-').replaceAll('/', '-') || 'frigo'}.png` })
    })
    for (const s of dopo) await controlla(s)
    await page.evaluate(() => { localStorage.clear() })
    await page.reload()
    for (const s of FUORI) await controlla(s)
  })
}
test('"riduci movimento": niente si sposta, solo dissolvenze brevi', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const viste: string[] = [];
    (window as unknown as { viste: string[] }).viste = viste
    const guarda = () => {
      for (const a of document.getAnimations()) {
        const t = a.effect?.getComputedTiming(), passi = a.effect instanceof KeyframeEffect ? a.effect.getKeyframes() : []
        const durata = Number(t?.duration ?? 0)
        if (durata > 130 || (durata > 1 && passi.some((p) => ['transform', 'translate', 'rotate', 'scale'].some((k) => k in p && p[k] !== 'none')))) viste.push(`${durata} ${JSON.stringify(passi)}`)
      }
      requestAnimationFrame(guarda)
    }
    guarda()
  })
  await dentro(page)
  await page.goto('')
  await page.getByRole('button', { name: /Latte intero/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Consumato' }).click()
  await page.getByRole('button', { name: 'Ripristina' }).click()
  for (const voce of ['Ricette', 'Spesa', 'Profilo', 'Aggiungi', 'Frigo']) await page.getByRole('link', { name: voce, exact: true }).click()
  await page.getByRole('radio', { name: 'Dispensa' }).check()
  await page.getByRole('link', { name: 'Profilo' }).click()
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { viste: string[] }).viste)).toEqual([])
})
test('il giro completo: aggiungere, consumare, ripristinare, spesa, ricetta, uscita', async ({ page }) => {
  await dentro(page)
  await page.goto('#/aggiungi/mano')
  const finestra = page.getByRole('dialog')
  await finestra.getByRole('textbox', { name: 'Nome', exact: true }).fill('Burro')
  await finestra.getByRole('textbox', { name: 'Scadenza' }).pressSequentially(scriviScadenza(tra(40)).replaceAll('/', ''))
  await finestra.getByRole('button', { name: 'Salva prodotto' }).click()
  await finestra.getByRole('button', { name: 'Torna al frigo' }).click()
  await page.getByRole('button', { name: /Burro/ }).click()
  await finestra.getByRole('button', { name: 'Consumato' }).click()
  await expect(page.getByRole('button', { name: /Burro/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ripristina' }).click()
  await expect(page.getByRole('button', { name: /Burro/ })).toBeVisible()
  await page.getByRole('link', { name: 'Spesa' }).click()
  await page.getByRole('textbox', { name: 'Aggiungi alla spesa' }).fill('Caffè')
  await page.keyboard.press('Enter')
  await page.getByRole('checkbox', { name: 'Caffè' }).click()
  await expect(page.getByRole('region', { name: 'Prese' }).getByRole('checkbox', { name: 'Caffè' })).toBeChecked()
  await page.getByRole('link', { name: 'Ricette' }).click()
  await page.getByRole('main').getByRole('link').first().click()
  await expect(page.getByRole('heading', { name: 'Procedimento' })).toBeVisible()
  await page.getByRole('link', { name: 'Profilo' }).click()
  await page.getByRole('button', { name: 'Esci', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible()
})
test('solo tastiera: dal menu a un prodotto consumato, sempre vedendo dove si è', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari salta i collegamenti con Tab finché non lo si chiede nelle sue impostazioni')
  await dentro(page)
  await page.goto('')
  await expect(page.getByRole('button', { name: /Latte intero/ })).toBeVisible()
  const vaiA = async (nome: RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const f = await page.evaluate(() => { const e = document.activeElement as HTMLElement; const s = getComputedStyle(e.closest('label') ?? e), q = getComputedStyle(e); return { nome: e.getAttribute('aria-label') ?? (e.textContent || (e as HTMLInputElement).labels?.[0]?.textContent) ?? '', segno: [s, q].some((x) => x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) >= 2) || e === document.body || e.tabIndex < 0 } })
      expect(f.segno, `non si vede il fuoco su "${f.nome}"`).toBe(true)
      if (nome.test(f.nome)) return
    }
    throw new Error(`Tab non arriva a ${String(nome)}`)
  }
  await vaiA(/Latte intero/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await vaiA(/^Consumato$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Il messaggio arriva quando la finestra ha finito di chiudersi: prima, quaranta Tab passerebbero in un decimo di secondo.
  await expect(page.getByRole('button', { name: 'Ripristina' })).toBeVisible()
  await vaiA(/^Ripristina$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /Latte intero/ })).toBeVisible()
  await vaiA(/^Profilo$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Profilo', level: 1 })).toBeVisible()
  await vaiA(/Fonti e licenze/)
})
test('primo caricamento: al massimo 280 KB compressi; disegni e lettore a parte', () => {
  const cartella = 'dist-locale/assets/', html = readFileSync('dist-locale/index.html', 'utf8')
  const prese = new Set<string>()
  const prendi = (f: string) => {
    if (prese.has(f)) return
    prese.add(f)
    for (const [, altro] of readFileSync(cartella + f, 'utf8').matchAll(/(?:^|[;}])(?:import|export)[^;()]*?from\s*["']\.\/([^"']+\.js)["']|import\s*["']\.\/([^"']+\.js)["']/g)) if (altro) prendi(altro)
  }
  for (const [, f] of html.matchAll(/assets\/([^"]+\.js)/g)) if (f) prendi(f)
  const kb = [...prese].reduce((t, f) => t + gzipSync(readFileSync(cartella + f)).length, 0) / 1024
  console.log(`JavaScript al primo caricamento: ${kb.toFixed(0)} KB`)
  expect(kb).toBeGreaterThan(100)
  expect(kb).toBeLessThanOrEqual(280)
  expect(readdirSync(cartella).filter((f) => f.endsWith('.wasm'))).toHaveLength(1)
  expect([...prese].map((f) => readFileSync(cartella + f, 'utf8')).join('')).not.toContain('ReadBarcodesParam')
})
