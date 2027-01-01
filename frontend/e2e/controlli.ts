import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export const MISURE = [[320, 640], [390, 844], [768, 1024], [1280, 800], [1728, 1000], [812, 375]] as const

export async function apri(page: Page, percorso: string) {
  await page.goto(`#/${percorso}`)
  await expect(page.locator('h1')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Firefox scrive nella console anche gli avvisi del riquadro di Cloudflare, che non è nostro. L'altro lo scrive a volte lo script di Cloudflare mentre il suo riquadro si apre: il gettone arriva lo stesso (visto 90 volte su 90). */
const DI_CLOUDFLARE = (testo: string) => /Permissions Policy: Skipping unsupported feature name.*challenges\.cloudflare\.com/.test(testo) || testo.startsWith("Failed to execute 'postMessage' on 'DOMWindow': The target origin provided ('https://challenges.cloudflare.com')")

/** Lo scrive Playwright: nelle prove il service worker è spento (playwright.config.ts). */
export const DI_PLAYWRIGHT = (testo: string) => testo.startsWith('Service Worker registration blocked by Playwright')

/** Niente scorrimento laterale, aree da toccare di 44 px, testi leggibili, accessibilità, nessun errore nella console. */
export async function controllaVista(page: Page, percorso: string, nome: string) {
  const errori: string[] = []
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !DI_CLOUDFLARE(m.text()) && !DI_PLAYWRIGHT(m.text())) errori.push(m.text()) })
  page.on('pageerror', (e) => errori.push(e.message))
  await apri(page, percorso)
  await controllaAperta(page)
  expect(errori).toEqual([])
  await page.screenshot({ path: `test-results/viste/${nome}.png` })
}

/** In WebKit lo scatto di Playwright aggiunge uno stile alla pagina, che la nostra politica rifiuta e scrive nella console. */
export async function scatta(page: Page, nome: string) {
  if (page.context().browser()?.browserType().name() !== 'webkit') await page.screenshot({ path: `test-results/viste/${nome}.png` })
}

/** Gli stessi controlli sulla schermata che è già aperta. */
export async function controllaAperta(page: Page) {
  // A metà di un movimento posti e colori non sono quelli veri.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)))
  const misure = await page.evaluate(() => {
    // Con il testo ingrandito una riga occupa più spazio nei due sensi.
    const grande = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
    const piccoli = Array.from(document.querySelectorAll('a, button, input:not([aria-hidden])')).map((e) => (e.matches('[type=checkbox]') ? e.closest('label') : null) ?? e)
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44) }).map((e) => e.textContent)
    const tagliati = Array.from(document.querySelectorAll('[data-tipo], nav a')).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)
    const schiacciati = Array.from(document.querySelectorAll('main li strong')).filter((e) => e.clientWidth < 80 && e.scrollHeight > 30 * grande).map((e) => e.textContent)
    const alti = Array.from(document.querySelectorAll('main li')).filter((e) => e.getBoundingClientRect().height > 300 * grande ** 2).map((e) => e.textContent.slice(0, 30))
    return { schiacciati, alti, laterale: Math.max(...Array.from(document.querySelectorAll(':root, .porta, dialog[open]')).map((e) => e.scrollWidth - e.clientWidth)), piccoli, tagliati }
  })
  expect(misure).toEqual({ schiacciati: [], alti: [], laterale: 0, piccoli: [], tagliati: [] })
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
}
