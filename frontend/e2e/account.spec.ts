import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { controllaAperta, controllaVista, MISURE } from './controlli.ts'

const POSTA = 'http://127.0.0.1:54324/api/v1'
const SUPABASE = 'http://127.0.0.1:54321'
interface Messaggio { ID: string; Subject: string }

const persona = () => ({ nome: 'Anna', email: `prova-${randomUUID()}@example.com`, password: `Prova-${randomUUID()}` })
type Persona = ReturnType<typeof persona>

async function messaggi(email: string, oggetto: string): Promise<Messaggio[]> {
  const r = await fetch(`${POSTA}/search?query=${encodeURIComponent(`to:"${email}" subject:"${oggetto}"`)}`)
  return ((await r.json()) as { messages: Messaggio[] }).messages
}
/** Il collegamento dell'ultima email con quell'oggetto. */
async function collegamento(email: string, oggetto: string, quante = 1): Promise<string> {
  await expect.poll(async () => (await messaggi(email, oggetto)).length, { timeout: 10_000 }).toBe(quante)
  const id = (await messaggi(email, oggetto))[0]?.ID ?? ''
  const { HTML } = (await (await fetch(`${POSTA}/message/${id}`)).json()) as { HTML: string }
  return (/href="([^"]+)"/.exec(HTML)?.[1] ?? '').replaceAll('&amp;', '&').replaceAll('&#43;', '+')
}
const titolo = (page: Page, testo: string) => expect(page.getByRole('heading', { level: 1, name: testo, exact: true })).toBeVisible()
const premi = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true }).click()

async function iscrivi(page: Page, p: Persona) {
  await page.goto('#/iscriviti')
  await page.getByLabel('Nome').fill(p.nome)
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(p.password)
  await premi(page, 'Crea account')
  await titolo(page, 'Controlla la posta')
}
async function accedi(page: Page, p: Persona, password = p.password) {
  await page.goto('#/accedi')
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await premi(page, 'Accedi')
}
/** Account confermato e già dentro. */
async function nuovoAccount(page: Page): Promise<Persona> {
  const p = persona()
  await iscrivi(page, p)
  await page.goto(await collegamento(p.email, 'Conferma la tua email'))
  await premi(page, 'Conferma email')
  await titolo(page, 'Frigo')
  return p
}
async function altroDispositivo(browser: Browser) {
  const contesto = await browser.newContext()
  return contesto.newPage()
}
const ritorna = (page: Page) => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })

test('iscrizione, conferma da un altro dispositivo, accesso, frigo vuoto', async ({ page, browser, request }) => {
  const p = persona()
  await iscrivi(page, p)
  await accedi(page, p)
  await titolo(page, 'Controlla la posta') // senza conferma non si entra
  await expect(page.getByText("Prima di accedere conferma l'email")).toBeVisible()
  await page.getByRole('link', { name: 'Torna ad Accedi' }).click()
  await titolo(page, 'Apri il tuo frigo')

  const link = await collegamento(p.email, 'Conferma la tua email')
  await request.get(link) // un filtro antispam apre il collegamento
  const altro = await altroDispositivo(browser)
  await altro.goto(link)
  await titolo(altro, "Conferma l'email")
  await altro.reload() // aprirlo due volte senza toccare non lo consuma
  await premi(altro, 'Conferma email')
  await titolo(altro, 'Frigo')

  await accedi(page, p)
  await titolo(page, 'Frigo')
  const leggi = (tabella: string) => page.evaluate(async ({ url, tabella }) => {
    const s = JSON.parse(localStorage.getItem('frigo4.sessione') ?? '{}') as { access_token: string }
    const r = await fetch(`${url}/rest/v1/${tabella}`, { headers: { apikey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH', Authorization: `Bearer ${s.access_token}` } })
    return (await r.json()) as unknown
  }, { url: SUPABASE, tabella })
  expect(await leggi('frigorifero?select=nome')).toEqual([{ nome: 'Il mio frigo' }])
  expect(await leggi('membro?select=ruolo')).toEqual([{ ruolo: 'proprietario' }])
  expect(await leggi('articolo?select=id')).toEqual([])
  await page.getByRole('link', { name: 'Profilo' }).click()
  await expect(page.getByText(p.email)).toBeVisible()

  await altro.goto(link)
  await premi(altro, 'Conferma email')
  await expect(altro.getByText('Il collegamento non vale più')).toBeVisible()
})

test('recupero: la vecchia password non vale più e gli altri dispositivi escono', async ({ page, browser }) => {
  const p = await nuovoAccount(page)
  const altro = await altroDispositivo(browser)
  await altro.goto('#/accedi')
  await altro.getByRole('link', { name: 'Password dimenticata' }).click()
  await altro.getByLabel('Email').fill(p.email)
  await premi(altro, 'Invia email')
  await titolo(altro, 'Controlla la posta')
  await altro.goto(await collegamento(p.email, 'Scegli una nuova password'))
  const campo = altro.getByLabel('Nuova password')
  await campo.fill(p.password)
  await premi(altro, 'Salva password')
  await expect(altro.getByText('Scegli una password diversa da quella di prima.')).toBeVisible()
  await expect(campo).toBeFocused()
  const nuova = `Nuova-${randomUUID()}`
  await campo.fill(nuova) // il codice è già stato usato: si deve poter riprovare lo stesso
  await premi(altro, 'Salva password')
  await titolo(altro, 'Frigo')
  await expect.poll(async () => (await messaggi(p.email, 'La tua password è cambiata')).length).toBe(1)

  await ritorna(page)
  await titolo(page, 'Apri il tuo frigo')
  await accedi(page, p)
  await expect(page.getByRole('alert')).toHaveText('Email o password non corrette.')
  await accedi(page, p, nuova)
  await titolo(page, 'Frigo')
})

test("email già iscritta: stesso messaggio di una nuova, nessuna email, la password resta quella", async ({ page, browser, request }) => {
  const p = await nuovoAccount(page), nuova = persona()
  const testo = async (chi: Persona) => {
    const altro = await altroDispositivo(browser)
    await iscrivi(altro, chi)
    return (await altro.getByRole('main').innerText()).replaceAll(chi.email, 'EMAIL')
  }
  expect(await testo({ ...p, password: 'tentativo-di-furto' })).toBe(await testo(nuova))
  await collegamento(nuova.email, 'Conferma la tua email')
  expect(await messaggi(p.email, 'Conferma la tua email')).toHaveLength(1)
  // Lo stesso vale per chi chiama il server senza passare dall'app.
  const chiama = async (email: string) => {
    const r = await request.post(`${SUPABASE}/auth/v1/signup`, { headers: { apikey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' }, data: { email, password: 'tentativo-di-furto', gotrue_meta_security: { captcha_token: 'XXXX.DUMMY.TOKEN.XXXX' } } })
    return [r.status(), Object.keys((await r.json()) as object).sort()]
  }
  expect(await chiama(p.email)).toEqual(await chiama(persona().email))
  const altro = await altroDispositivo(browser)
  await accedi(altro, p, 'tentativo-di-furto')
  await expect(altro.getByRole('alert')).toHaveText('Email o password non corrette.')
})
test('recupero e accesso non dicono se un indirizzo è iscritto', async ({ page }) => {
  const p = persona()
  await accedi(page, p)
  await expect(page.getByRole('alert')).toHaveText('Email o password non corrette.')
  await page.goto('#/recupera')
  await page.getByLabel('Email').fill(p.email)
  await premi(page, 'Invia email')
  await titolo(page, 'Controlla la posta')
  expect(await messaggi(p.email, 'Scegli una nuova password')).toEqual([])
})
test("l'email si può richiedere di nuovo, e vale quella nuova", async ({ page }) => {
  const p = persona()
  await iscrivi(page, p)
  await collegamento(p.email, 'Conferma la tua email')
  await page.waitForTimeout(1100) // il server accetta una email al secondo
  await premi(page, 'Invia di nuovo')
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Richiesta inviata di nuovo. Può volerci qualche minuto.')
  await page.goto(await collegamento(p.email, 'Conferma la tua email', 2))
  await premi(page, 'Conferma email')
  await titolo(page, 'Frigo')
})

test('password di 9 caratteri: lo dice accanto al campo e non parte nulla', async ({ page }) => {
  const richieste: string[] = []
  page.on('request', (r) => { if (r.url().startsWith(SUPABASE)) richieste.push(r.url()) })
  await page.goto('#/iscriviti')
  await page.getByLabel('Nome').fill('Anna')
  await page.getByLabel('Email').fill('anna@example.com')
  const campo = page.getByLabel('Password', { exact: true })
  await campo.fill('123456789')
  await premi(page, 'Crea account')
  await expect(campo).toHaveAccessibleDescription('Usa almeno 10 caratteri Almeno 10 caratteri.')
  await expect(campo).toBeFocused()
  expect(richieste).toEqual([])
})

test('uscita: sessione e copia locale cancellate, i dati della 3.1 no', async ({ page }) => {
  await nuovoAccount(page)
  await page.evaluate(() => { localStorage.setItem('frigo-v1', '{}'); localStorage.setItem('frigo4.articoli', 'x'); sessionStorage.setItem('frigo4.bozza', 'x') })
  await page.goto('#/profilo')
  await premi(page, 'Esci')
  await titolo(page, 'Apri il tuo frigo')
  expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([['frigo-v1'], []])
  await page.goBack()
  await titolo(page, 'Apri il tuo frigo')
})
test('senza rete da questo dispositivo si esce lo stesso; dagli altri no, e lo dice', async ({ page, context }) => {
  await nuovoAccount(page)
  await page.goto('#/profilo')
  await context.route(`${SUPABASE}/**`, (r) => r.abort())
  await premi(page, 'Esci da tutti i dispositivi')
  await expect(page.getByRole('alert')).toHaveText('Non riesco a collegarmi. Controlla la rete e riprova.')
  await premi(page, 'Esci')
  await titolo(page, 'Apri il tuo frigo')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
test('"Esci" lascia dentro gli altri dispositivi, "Esci da tutti" no', async ({ page, browser }) => {
  const p = await nuovoAccount(page), altro = await altroDispositivo(browser)
  await accedi(altro, p)
  await titolo(altro, 'Frigo')
  await page.goto('#/profilo')
  await premi(page, 'Esci')
  await titolo(page, 'Apri il tuo frigo')
  await altro.reload()
  await titolo(altro, 'Frigo')
  await accedi(page, p)
  await page.getByRole('link', { name: 'Profilo' }).click()
  await premi(page, 'Esci da tutti i dispositivi')
  await titolo(page, 'Apri il tuo frigo')
  await altro.evaluate(() => { localStorage.setItem('frigo4.articoli', 'x') })
  await ritorna(altro)
  await titolo(altro, 'Apri il tuo frigo')
  expect(await altro.evaluate(() => localStorage.getItem('frigo4.articoli'))).toBeNull()
})
test("se entra un'altra persona, della prima non resta la copia", async ({ page, browser }) => {
  await nuovoAccount(page)
  await page.evaluate(() => { localStorage.setItem('frigo4.articoli', 'di Anna') })
  const altro = await altroDispositivo(browser), bruno = persona()
  await iscrivi(altro, bruno)
  await page.goto(await collegamento(bruno.email, 'Conferma la tua email'))
  await premi(page, 'Conferma email')
  await titolo(page, 'Frigo')
  expect(await page.evaluate(() => localStorage.getItem('frigo4.articoli'))).toBeNull()
})

test('chi non ha fatto accesso viene mandato ad Accedi e poi torna dove voleva', async ({ page, browser }) => {
  const p = await nuovoAccount(page), altro = await altroDispositivo(browser)
  await altro.goto('#/spesa')
  await titolo(altro, 'Apri il tuo frigo')
  await altro.getByLabel('Email').fill(p.email)
  await altro.getByLabel('Password', { exact: true }).fill(p.password)
  await altro.keyboard.press('Enter')
  await titolo(altro, 'Spesa')
  await altro.goto('#/accedi')
  await titolo(altro, 'Frigo')
})
test('se il controllo anti-bot non si carica lo dice, e "Riprova" lo rimette a posto', async ({ page, context }) => {
  await context.route('https://challenges.cloudflare.com/**', (r) => r.abort())
  await page.goto('#/accedi')
  await expect(page.getByRole('alert')).toContainText('Il controllo anti-bot non si è caricato')
  await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toHaveCount(0)
  await context.unroute('https://challenges.cloudflare.com/**')
  await premi(page, 'Riprova')
  const p = persona()
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(p.password)
  await premi(page, 'Accedi')
  await expect(page.getByRole('alert')).toHaveText('Email o password non corrette.')
})
test('il server rifiuta chi salta il controllo anti-bot o la lunghezza minima', async ({ request }) => {
  const manda = async (percorso: string, dati: object) => {
    const r = await request.post(`${SUPABASE}/auth/v1/${percorso}`, { headers: { apikey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' }, data: dati })
    return ((await r.json()) as { error_code?: string }).error_code
  }
  const p = persona()
  expect(await manda('signup', { email: p.email, password: p.password })).toBe('captcha_failed')
  expect(await manda('token?grant_type=password', { email: p.email, password: p.password })).toBe('captcha_failed')
  expect(await manda('recover', { email: p.email })).toBe('captcha_failed')
  expect(await manda('signup', { email: p.email, password: '123456789', gotrue_meta_security: { captcha_token: 'XXXX.DUMMY.TOKEN.XXXX' } })).toBe('weak_password')
})
test("la versione locale non conosce l'indirizzo del progetto vero", () => {
  for (const f of ['index.html', ...readdirSync('dist-locale/assets').filter((n) => n.endsWith('.js')).map((n) => `assets/${n}`)]) {
    expect(readFileSync(`dist-locale/${f}`, 'utf8'), f).not.toContain('voegoxlicsodsnzipdsz')
  }
})

test('Profilo e "Controlla la posta" a tutte le misure, con nome ed email molto lunghi', async ({ page }) => {
  const p = { ...persona(), nome: 'W'.repeat(40), email: `${'w'.repeat(26)}${randomUUID()}@${'w'.repeat(50)}.example.com` }
  await iscrivi(page, p)
  const viste = async (nome: string, controlla: () => Promise<void>) => {
    for (const [width, height] of MISURE) {
      await page.setViewportSize({ width, height })
      await controlla()
      await page.screenshot({ path: `test-results/viste/${width}-${nome}.png` })
    }
  }
  await viste('posta', () => controllaAperta(page))
  await page.goto(await collegamento(p.email, 'Conferma la tua email'))
  await premi(page, 'Conferma email')
  await page.getByRole('link', { name: 'Profilo' }).click()
  await titolo(page, 'Profilo')
  await viste('profilo', () => controllaAperta(page))
})
test('su computer il pulsante sta subito sotto i campi, dentro il foglio', async ({ page }) => {
  await page.setViewportSize({ width: 1728, height: 1000 })
  await page.goto('#/accedi')
  const sopra = await page.getByText('Mostra la password').boundingBox()
  const sotto = await page.getByRole('button', { name: 'Accedi', exact: true }).boundingBox()
  const distanza = (sotto?.y ?? 0) - (sopra?.y ?? 0) - (sopra?.height ?? 0)
  expect(distanza).toBeGreaterThanOrEqual(0)
  expect(distanza).toBeLessThan(60)
  expect(sotto?.width).toBeGreaterThan(300) // largo quanto il foglio
})
test('un solo comando per mostrare la password: quello di Edge è nascosto', () => {
  const css = readdirSync('dist-locale/assets').filter((n) => n.endsWith('.css')).map((n) => readFileSync(`dist-locale/assets/${n}`, 'utf8')).join('')
  expect(css).toMatch(/::-ms-reveal\{display:none/)
})

test('la scelta "Accedi / Crea account" cambia pagina e tiene il fuoco', async ({ page }) => {
  await page.goto('#/accedi')
  await page.getByRole('radio', { name: 'Accedi' }).focus()
  await page.keyboard.press('ArrowRight')
  await titolo(page, 'Crea il tuo frigo')
  expect(new URL(page.url()).hash).toBe('#/iscriviti')
  await expect(page.getByRole('radio', { name: 'Crea account' })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await titolo(page, 'Apri il tuo frigo')
  await expect(page.getByRole('radio', { name: 'Accedi' })).toBeFocused()
})
test('dopo l\'accesso la porta si apre e intanto il frigo si può già usare; uscendo si richiude', async ({ page }) => {
  const p = await nuovoAccount(page)
  const porta = page.locator('[data-porta]')
  await expect(porta).toHaveCount(0)
  await page.reload()
  await titolo(page, 'Frigo')
  await expect(porta).toHaveCount(0) // chi è già dentro non la vede
  await page.getByRole('link', { name: 'Profilo' }).click()
  await premi(page, 'Esci')
  await titolo(page, 'Apri il tuo frigo')
  // Rallentata, per avere il tempo di toccare mentre si apre.
  await page.evaluate(() => { const vero = Reflect.get(Element.prototype, 'animate') as (this: Element, p: Keyframe[], o: KeyframeAnimationOptions) => Animation; Element.prototype.animate = function (this: Element, passi, o) { return vero.call(this, passi as Keyframe[], { ...(o as KeyframeAnimationOptions), duration: 6000 }) } })
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(p.password)
  await premi(page, 'Accedi')
  await titolo(page, 'Frigo')
  await expect(porta).toHaveCount(1)
  await expect(porta).toHaveText('')
  await page.getByRole('link', { name: 'Spesa' }).click()
  await titolo(page, 'Spesa')
  await expect(porta).toHaveCount(1)
  await expect(porta).toHaveCount(0, { timeout: 8000 })
})
test('con "riduci movimento" la porta non gira: si dissolve', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const p = await nuovoAccount(page)
  await page.getByRole('link', { name: 'Profilo' }).click()
  await premi(page, 'Esci')
  await accedi(page, p)
  await titolo(page, 'Frigo')
  await expect(page.locator('[data-porta]')).toHaveCount(0, { timeout: 1000 })
})

for (const [width, height] of MISURE) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height } })
    for (const s of ['accedi', 'iscriviti', 'recupera', 'conferma', 'conferma?token_hash=x', 'nuova-password?token_hash=x']) {
      test(`#/${s}`, async ({ page }) => { await controllaVista(page, s, `${width}-${s.replace(/\?.*/, '-aperta')}`) })
    }
  })
}
