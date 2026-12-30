import { expect, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, riga } from '../prove/locale.ts'

/** Da solo, dopo le altre prove: altrimenti misurerebbe quanto è occupato il computer. */
test('300 prodotti con il processore rallentato 4 volte: elenco entro 1 secondo, ricerca fluida', async ({ page }) => {
  const { db, sessione } = await dispositivo(await creaAccount())
  await metti(db, Array.from({ length: 300 }, (_, i) => riga({ nome: `Prodotto ${i}`, marca: 'Marca', scadenza: `2027-${String((i % 12) + 1).padStart(2, '0')}-15`, categoria: ['latte', 'uova', 'riso', 'pollo'][i % 4] ?? 'altro' })))
  await page.addInitScript((s) => {
    localStorage.setItem('frigo4.sessione', s)
    new MutationObserver((_, o) => {
      if (!document.querySelector('.merce li')) return
      o.disconnect()
      requestAnimationFrame(() => { setTimeout(() => { document.documentElement.dataset['pronto'] = String(performance.now()) }) })
    }).observe(document, { childList: true, subtree: true })
  }, JSON.stringify(sessione))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const tempi: number[] = []
  for (let i = 0; i < 5; i++) {
    await page.goto('about:blank')
    await page.goto('')
    await page.waitForSelector('html[data-pronto]')
    tempi.push(Number(await page.locator('html').getAttribute('data-pronto')))
  }
  const lettera = await page.getByRole('searchbox').evaluate(async (e: HTMLInputElement) => {
    const inizio = performance.now()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(e, 'prodotto 29')
    e.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((f) => { requestAnimationFrame(() => { setTimeout(f) }) })
    return performance.now() - inizio
  })
  const mediana = tempi.sort((a, b) => a - b)[2] ?? Infinity
  console.log(`Elenco: ${tempi.map((t) => Math.round(t)).join(', ')} ms. Lettera: ${Math.round(lettera)} ms`)
  expect(mediana).toBeLessThan(1000)
  expect(lettera).toBeLessThan(200)
})
test('elenco delle categorie con il processore rallentato 4 volte: aperto entro 300 ms', async ({ page }) => {
  await page.goto('http://127.0.0.1:4180/il-mio-frigo/#/profilo/categoria')
  const bottone = page.getByRole('dialog').getByRole('button', { name: /^Categoria/ })
  await bottone.waitFor()
  await page.waitForTimeout(600)
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const tempi: number[] = []
  for (let i = 0; i < 5; i++) {
    tempi.push(await bottone.evaluate(async (e: HTMLElement) => {
      const inizio = performance.now()
      e.click()
      await new Promise((f) => { requestAnimationFrame(() => { setTimeout(f) }) })
      return document.querySelector('[role=option]') ? performance.now() - inizio : Infinity
    }))
    await page.getByRole('button', { name: 'Indietro' }).click()
    await page.waitForTimeout(400)
  }
  console.log(`Categorie: ${tempi.map((t) => Math.round(t)).join(', ')} ms`)
  expect(tempi.sort((a, b) => a - b)[2] ?? Infinity).toBeLessThan(300)
})
