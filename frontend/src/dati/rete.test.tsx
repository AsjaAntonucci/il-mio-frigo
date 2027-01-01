import { act, renderHook } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// Con il vero client di Supabase: ciò che conta qui è come si comporta lui quando la rete manca e poi torna.
const ORA = () => Math.floor(Date.now() / 1000)
const sessione = (id: string, scade: number) => ({
  access_token: `tok-${id}`, refresh_token: `ref-${id}`, token_type: 'bearer', expires_in: 3600, expires_at: scade,
  user: { id, email: `${id}@example.com`, user_metadata: { nome: id }, app_metadata: {}, aud: 'authenticated', created_at: '' },
})
const LATTE = { id: 'L', nome: 'Latte', categoria: 'latte', comprata: false }
let acceso = true, righe: unknown[] = [], scritte: string[] = [], accessoChiuso = false
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
const server = (u: RequestInfo | URL, o: RequestInit = {}): Promise<Response> => {
  const url = u instanceof Request ? u.url : String(u), metodo = o.method ?? 'GET', chi = new Headers(o.headers).get('authorization') ?? ''
  if (!acceso) return Promise.reject(new TypeError('Failed to fetch'))
  if (url.includes('/token')) return Promise.resolve(accessoChiuso ? json({ code: 'refresh_token_not_found', message: 'x' }, 400) : json(sessione('anna', ORA() + 3600)))
  if (url.includes('/logout')) return Promise.resolve(new Response(null, { status: 204 }))
  if (url.includes('/user')) return Promise.resolve(json(sessione('anna', 0).user))
  if (!url.includes('/rest/')) return Promise.resolve(json({}))
  if (!chi.includes('tok-')) return Promise.resolve(json({ code: '42501', message: 'permission denied' }, 401))
  if (metodo !== 'GET') scritte.push(metodo)
  // Un aggiornamento torna solo le righe che ci sono ancora.
  return Promise.resolve(metodo === 'POST' ? new Response(null, { status: 201 }) : json(righe))
}
const passa = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const dentro = (scade: number) => { localStorage.setItem('frigo4.sessione', JSON.stringify(sessione('anna', scade))); localStorage.setItem('frigo4.utente', 'anna') }
const copia = (dati: unknown[]) => { localStorage.setItem('frigo4.copia.spesa', JSON.stringify({ utente: 'anna', quando: Date.now() - 86_400_000, dati })) }
async function apri() {
  vi.resetModules()
  const s = await import('./sessione.tsx'), spesa = await import('./spesa.ts'), { richieste } = await import('./richieste.ts')
  const { result } = renderHook(() => ({ io: s.useSessione(), spesa: spesa.useSpesa() }), { wrapper: ({ children }) => <QueryClientProvider client={richieste}><s.ProviderSessione>{children}</s.ProviderSessione></QueryClientProvider> })
  return { ...s, ...spesa, schermo: result }
}
const rete = async (si: boolean) => { acceso = si; vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(si); act(() => { window.dispatchEvent(new Event(si ? 'online' : 'offline')) }); await passa(0) }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.stubGlobal('fetch', server)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  acceso = true; accessoChiuso = false; righe = []; scritte = []
  localStorage.clear(); sessionStorage.clear()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test.each([5, 40, 70])('accesso scaduto, %i secondi senza rete: quando torna le novità arrivano subito', async (secondi) => {
  dentro(ORA() - 100)
  copia([LATTE])
  await rete(false)
  const { schermo } = await apri()
  await passa(secondi * 1000)
  expect(schermo.current).toMatchObject({ io: { stato: 'dentro' }, spesa: { stato: 'vecchio', voci: [LATTE] } })
  righe = [LATTE, { ...LATTE, id: 'P', nome: 'Pane' }]
  await rete(true)
  await passa(6_000)
  expect(schermo.current.spesa).toMatchObject({ stato: 'pronto', voci: righe })
})
test('tornata la rete, mentre si rilegge non si dice più "Non riesco a collegarmi"', async () => {
  dentro(ORA() + 3600)
  copia([LATTE])
  await rete(false)
  const { schermo } = await apri()
  await passa(10_000)
  expect(schermo.current.spesa.errore).not.toBeNull()
  let rispondi: () => void = () => undefined
  vi.stubGlobal('fetch', (u: string, o: RequestInit) => new Promise((f) => { rispondi = () => { f(server(u, o)) } }))
  await rete(true)
  await passa(100)
  expect(schermo.current.spesa).toMatchObject({ stato: 'vecchio', errore: null })
  rispondi()
})
test.each([true, false])('la voce era nella copia (presa: %s) ma sul server non c\'è più: si aggiunge davvero', async (comprata) => {
  dentro(ORA() + 3600)
  copia([{ ...LATTE, comprata }])
  const { aggiungiAllaSpesa } = await apri()
  const esito = aggiungiAllaSpesa('latte')
  await passa(100)
  expect(await esito).toBe('aggiunta')
  expect(scritte).toContain('POST')
})
test('letta adesso, e tolta da un altro un attimo dopo: si aggiunge lo stesso', async () => {
  dentro(ORA() + 3600)
  righe = [{ ...LATTE, comprata: true }]
  const { aggiungiAllaSpesa, schermo } = await apri()
  await passa(100)
  expect(schermo.current.spesa.stato).toBe('pronto')
  righe = []
  const esito = aggiungiAllaSpesa('latte')
  await passa(100)
  expect(await esito).toBe('aggiunta')
  expect(scritte).toEqual(['PATCH', 'POST'])
})
test('una spunta non riuscita non fa sembrare di oggi i dati di ieri', async () => {
  dentro(ORA() + 3600)
  copia([LATTE])
  const { segnaComprata, schermo } = await apri()
  acceso = false
  await passa(5_000)
  const prima = schermo.current.spesa.aggiornatoIl
  const spunta = segnaComprata('L', true).catch(() => 'no')
  await passa(20_000)
  expect(await spunta).toBe('no')
  expect(schermo.current.spesa).toMatchObject({ stato: 'vecchio', aggiornatoIl: prima, voci: [LATTE] })
})

const bozza = () => { sessionStorage.setItem('frigo4.bozza', JSON.stringify({ utente: 'anna' })) }
const altraScheda = (chi: string) => { const c = new BroadcastChannel('frigo4.uscita'); c.postMessage(chi); return () => { c.close() } }
/** I messaggi tra schede arrivano con l'orologio vero. */
const messaggi = async () => { vi.useRealTimers(); await act(() => new Promise((f) => setTimeout(f, 50))) }
test('"Esci" in un\'altra scheda, anche senza rete: qui si esce subito, e non resta niente', async () => {
  dentro(ORA() + 3600)
  bozza()
  const { schermo } = await apri()
  await passa(100)
  localStorage.clear()
  const chiudi = altraScheda('anna')
  await messaggi()
  chiudi()
  expect(schermo.current.io.stato).toBe('fuori')
  expect(sessionStorage.length).toBe(0)
})
test('"Esci" qui lo dice alle altre schede, senza aspettare Supabase', async () => {
  dentro(ORA() - 100)
  await rete(false)
  const { esci } = await apri(), sentito: unknown[] = [], altra = new BroadcastChannel('frigo4.uscita')
  altra.onmessage = (e: MessageEvent) => { sentito.push(e.data) }
  await passa(100)
  const uscita = esci('qui')
  await passa(0)
  await uscita
  expect(localStorage.length).toBe(0)
  await messaggi()
  altra.close()
  expect(sentito).toEqual(['anna'])
})
test('accesso chiuso dal server, scoperto prima da un\'altra scheda: la bozza di questa resta', async () => {
  dentro(ORA() + 3600)
  bozza()
  const { schermo } = await apri()
  await passa(100)
  localStorage.removeItem('frigo4.utente') // L'ha tolto l'altra scheda.
  accessoChiuso = true
  localStorage.setItem('frigo4.sessione', JSON.stringify(sessione('anna', ORA() - 100)))
  await passa(60_000)
  expect(schermo.current.io.stato).toBe('fuori')
  expect(sessionStorage.getItem('frigo4.bozza')).not.toBeNull()
})
test('due tocchi di fila mettono nella spesa una voce sola', async () => {
  dentro(ORA() + 3600)
  copia([])
  const { aggiungiAllaSpesa } = await apri()
  const esiti = Promise.all([aggiungiAllaSpesa('caffè'), aggiungiAllaSpesa('Caffe'), aggiungiAllaSpesa('Pane')])
  await passa(100)
  await esiti
  expect(scritte).toEqual(['POST', 'POST'])
})
