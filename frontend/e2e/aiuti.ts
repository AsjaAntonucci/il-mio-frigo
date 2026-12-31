import { randomUUID } from 'node:crypto'
import { type Browser, expect, type Page } from '@playwright/test'

export const POSTA = 'http://127.0.0.1:54324/api/v1'
export const SUPABASE = 'http://127.0.0.1:54321'
export interface Messaggio { ID: string; Subject: string }

export const persona = () => ({ nome: 'Anna', email: `prova-${randomUUID()}@example.com`, password: `Prova-${randomUUID()}` })
export type Persona = ReturnType<typeof persona>

export async function messaggi(email: string, oggetto: string): Promise<Messaggio[]> {
  const r = await fetch(`${POSTA}/search?query=${encodeURIComponent(`to:"${email}" subject:"${oggetto}"`)}`)
  return ((await r.json()) as { messages: Messaggio[] }).messages
}
/** Il collegamento dell'ultima email con quell'oggetto. */
export async function collegamento(email: string, oggetto: string, quante = 1): Promise<string> {
  await expect.poll(async () => (await messaggi(email, oggetto)).length, { timeout: 10_000 }).toBe(quante)
  const id = (await messaggi(email, oggetto))[0]?.ID ?? ''
  const { HTML } = (await (await fetch(`${POSTA}/message/${id}`)).json()) as { HTML: string }
  return (/href="([^"]+)"/.exec(HTML)?.[1] ?? '').replaceAll('&amp;', '&').replaceAll('&#43;', '+')
}
export const titolo = (page: Page, testo: string) => expect(page.getByRole('heading', { level: 1, name: testo, exact: true })).toBeVisible()
export const premi = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true }).click()

export async function iscrivi(page: Page, p: Persona) {
  await page.goto('#/iscriviti')
  await page.getByLabel('Nome').fill(p.nome)
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(p.password)
  await premi(page, 'Crea account')
  await titolo(page, 'Controlla la posta')
}
export async function accedi(page: Page, p: Persona, password = p.password) {
  await page.goto('#/accedi')
  await page.getByLabel('Email').fill(p.email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await premi(page, 'Accedi')
}
/** Account confermato e già dentro. */
export async function nuovoAccount(page: Page): Promise<Persona> {
  const p = persona()
  await iscrivi(page, p)
  await page.goto(await collegamento(p.email, 'Conferma la tua email'))
  await premi(page, 'Conferma email')
  await titolo(page, 'Frigo')
  return p
}
export async function altroDispositivo(browser: Browser) {
  const contesto = await browser.newContext()
  return contesto.newPage()
}
