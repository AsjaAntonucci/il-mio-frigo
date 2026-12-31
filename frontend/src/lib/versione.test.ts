import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

class Finto extends EventTarget {
  state = 'installing'
  postMessage = vi.fn()
  passa(stato: string) { this.state = stato; this.dispatchEvent(new Event('statechange')) }
}
class Registrazione extends EventTarget {
  installing: Finto | null = null
  waiting: Finto | null = null
  active: Finto | null = null
  update = vi.fn(() => Promise.resolve())
  /** Il browser trova un sw.js diverso. */
  trova() { const w = new Finto(); this.installing = w; this.dispatchEvent(new Event('updatefound')); return w }
}
const ricarica = vi.fn()
let r: Registrazione, sw: EventTarget & { controller: Finto | null; register: ReturnType<typeof vi.fn> }, memorie: string[]

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubEnv('PROD', true)
  ricarica.mockClear()
  r = new Registrazione()
  memorie = []
  sw = Object.assign(new EventTarget(), { controller: null as Finto | null, register: vi.fn(() => Promise.resolve(r)) })
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
  vi.stubGlobal('caches', { keys: () => Promise.resolve(memorie) })
  vi.stubGlobal('location', { reload: ricarica })
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
const assesta = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
async function apri() {
  const { registra, useVersioneNuova } = await import('./versione.ts')
  registra()
  const { result } = renderHook(useVersioneNuova)
  await assesta()
  return result
}
/** Il telefono ha già la 4.0, e la pagina viene da lì. */
function giaInstallata() { memorie = ['casa4-1']; r.active = sw.controller = new Finto() }
const cambiaGuida = async () => { sw.dispatchEvent(new Event('controllerchange')); await assesta() }
const installa = async (w: Finto) => { act(() => { w.passa('installed') }); r.installing = null; r.waiting = w; await assesta() }

test('registra sw.js alla radice dell\'app, a pagina caricata', async () => {
  const stato = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive')
  await apri()
  expect(sw.register).not.toHaveBeenCalled()
  stato.mockReturnValue('complete')
  window.dispatchEvent(new Event('load'))
  await assesta()
  expect(sw.register.mock.calls).toEqual([[`${import.meta.env.BASE_URL}sw.js`]])
})
test('in sviluppo non registra niente', async () => {
  vi.stubEnv('PROD', false)
  await apri()
  expect(sw.register).not.toHaveBeenCalled()
})
test('un browser che non lo sa fare, o che rifiuta, non dà errori', async () => {
  const errore = vi.spyOn(console, 'error')
  sw.register.mockRejectedValue(new Error('vietato'))
  expect((await apri()).current.pronta).toBe(false)
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.resetModules()
  expect((await apri()).current.pronta).toBe(false)
  expect(errore).not.toHaveBeenCalled()
})

test('alla prima installazione non avvisa, a quella dopo sì, anche se la pagina è rimasta aperta', async () => {
  const w = r.installing = new Finto(), v = await apri()
  // I browser annunciano dopo la registrazione ciò che si sta già installando.
  r.dispatchEvent(new Event('updatefound'))
  await installa(w)
  expect(v.current.pronta).toBe(false)
  r.active = w
  await installa(r.trova())
  expect(v.current.pronta).toBe(true)
})
test.each([['dalla 3.1', ['frigo-a1', 'frigo-foto']], ['dal segnaposto pubblicato il 31/12/2026, che non ha memorie sue', []]])('passando %s non avvisa', async (_, prima) => {
  memorie = prima
  r.active = sw.controller = new Finto()
  const v = await apri(), w = r.trova()
  // A questo punto la 4.0 ha già creato la sua memoria.
  memorie = [...prima, 'casa4-1']
  await installa(w)
  await cambiaGuida()
  expect(v.current.pronta).toBe(false)
})
test('versione nuova trovata mentre si usa l\'app: avvisa solo quando è installata', async () => {
  giaInstallata()
  const v = await apri(), w = r.trova()
  await assesta()
  expect(v.current.pronta).toBe(false)
  await installa(w)
  expect(v.current.pronta).toBe(true)
})
test('se l\'installazione fallisce non avvisa', async () => {
  giaInstallata()
  const v = await apri(), w = r.trova()
  w.passa('redundant')
  await assesta()
  expect(v.current.pronta).toBe(false)
})
test('già in attesa all\'apertura: avvisa', async () => {
  giaInstallata()
  r.waiting = new Finto()
  expect((await apri()).current.pronta).toBe(true)
})
test('già attivata da un\'altra scheda: avvisa e non ricarica da sola', async () => {
  giaInstallata()
  const v = await apri()
  await cambiaGuida()
  expect(v.current.pronta).toBe(true)
  expect(ricarica).not.toHaveBeenCalled()
})

test('"Aggiorna": manda il messaggio, aspetta il cambio e ricarica una volta sola', async () => {
  giaInstallata()
  const w = r.waiting = new Finto(), v = await apri()
  v.current.aggiorna()
  v.current.aggiorna()
  expect(w.postMessage.mock.calls).toEqual([['passa']])
  expect(ricarica).not.toHaveBeenCalled()
  await cambiaGuida()
  await cambiaGuida()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(ricarica).toHaveBeenCalledOnce()
})
test('"Aggiorna" senza risposta: dopo pochi secondi ricarica lo stesso', async () => {
  giaInstallata()
  r.waiting = new Finto()
  const v = await apri()
  v.current.aggiorna()
  await vi.advanceTimersByTimeAsync(5000)
  expect(ricarica).toHaveBeenCalledOnce()
})
test('"Aggiorna" quando non c\'è più niente in attesa: ricarica subito', async () => {
  giaInstallata()
  const v = await apri()
  await cambiaGuida()
  v.current.aggiorna()
  expect(ricarica).toHaveBeenCalledOnce()
})

test('tornando sull\'app cerca una versione nuova, al massimo una volta all\'ora e senza errori se manca la rete', async () => {
  giaInstallata()
  await apri()
  r.update.mockRejectedValue(new Error('senza rete'))
  const visibile = vi.spyOn(document, 'visibilityState', 'get')
  const torna = async (minuti: number, stato: DocumentVisibilityState = 'visible') => {
    await vi.advanceTimersByTimeAsync(minuti * 60_000)
    visibile.mockReturnValue(stato)
    document.dispatchEvent(new Event('visibilitychange'))
    await assesta()
    return r.update.mock.calls.length
  }
  expect([await torna(30), await torna(31, 'hidden'), await torna(0), await torna(59), await torna(1)]).toEqual([0, 0, 1, 1, 2])
})
