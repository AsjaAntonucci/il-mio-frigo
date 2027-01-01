import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ProviderMessaggio } from '@/componenti/Messaggio.tsx'
import { ErroreDati } from '@/dati/errori.ts'
import type { Frigorifero, PersonaDelFrigo } from '@/dati/frigorifero.ts'
import { oggi } from '@/dominio/date.ts'
import { Profilo } from './Profilo.tsx'

interface Lettura { frigo: unknown; errore: unknown; riprova: () => void }
const rete = vi.hoisted(() => {
  const lettura: Lettura = { frigo: undefined, errore: null, riprova: () => {} }
  const sprechi: { righe: unknown[] | undefined; errore: unknown } = { righe: [], errore: null }
  return {
    lettura, sprechi,
    rinominaFrigorifero: vi.fn(), rinominaPersona: vi.fn(), rimuoviPersona: vi.fn(), esciDalFrigo: vi.fn(), leggiMieiDati: vi.fn(),
    creaInvito: vi.fn(), esci: vi.fn(),
  }
})
vi.mock('@/dati/frigorifero.ts', () => ({
  PERSONE_MASSIME: 10,
  useFrigorifero: () => rete.lettura,
  rinominaFrigorifero: rete.rinominaFrigorifero, rinominaPersona: rete.rinominaPersona, rimuoviPersona: rete.rimuoviPersona,
  esciDalFrigo: rete.esciDalFrigo, leggiMieiDati: rete.leggiMieiDati, creaInvito: rete.creaInvito,
  linkInvito: (codice: string) => `https://prova.test/#/invito/${codice}`,
}))
vi.mock('@/dati/sessione.tsx', () => ({ useSessione: () => ({ stato: 'dentro', utente: { id: 'a', email: 'anna@prova.test', nome: 'Anna' } }), esci: rete.esci }))
vi.mock('@/dati/supabase.ts', () => ({ supabase: {} }))
vi.mock('@/dati/sprechi.ts', () => ({ useSprechi: () => ({ ...rete.sprechi, riprova: () => {} }) }))

const persona = (id: string, nome: string, altro: Partial<PersonaDelFrigo> = {}): PersonaDelFrigo => ({ id, nome, proprietario: false, io: false, ...altro })
const ANNA = persona('a', 'Anna', { proprietario: true, io: true }), BRUNO = persona('b', 'Bruno'), CARLA = persona('c', 'Carla')
const casa = (persone: readonly PersonaDelFrigo[] = [ANNA], mio = true): Frigorifero => ({ nome: 'Il mio frigo', mio, persone })
/** Anna è dentro il frigo di Bruno. */
const ospite = () => casa([persona('b', 'Bruno', { proprietario: true }), persona('a', 'Anna', { io: true }), CARLA], false)

let richieste = new QueryClient()
beforeEach(() => {
  localStorage.clear()
  onlineManager.setOnline(true)
  richieste = new QueryClient()
  for (const f of Object.values(rete)) if (vi.isMockFunction(f)) f.mockReset()
  rete.lettura = { frigo: casa(), errore: null, riprova: vi.fn() }
  rete.sprechi = { righe: [], errore: null }
  rete.creaInvito.mockResolvedValue({ codice: 'a'.repeat(64), scade: new Date(Date.now() + 86_400_000).toISOString() })
  rete.esci.mockResolvedValue(null)
})

const albero = () => <QueryClientProvider client={richieste}><MemoryRouter><ProviderMessaggio><Profilo /></ProviderMessaggio></MemoryRouter></QueryClientProvider>
function mostra(frigo?: Frigorifero) {
  if (frigo) rete.lettura.frigo = frigo
  return { user: userEvent.setup(), ...render(albero()) }
}
const sezione = () => within(screen.getByRole('region', { name: 'Il tuo frigo' }))
const finestra = () => within(screen.getByRole('dialog'))
const bottone = (name: string | RegExp) => screen.getByRole('button', { name })
const chiusa = () => waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
const detto = (testo: string) => waitFor(() => { expect(document.querySelector('[data-messaggio]')?.textContent).toBe(testo) })
function inSospeso<T>() {
  let risolvi!: (x: T) => void, rifiuta!: (e: unknown) => void
  const promessa = new Promise<T>((si, no) => { risolvi = si; rifiuta = no })
  return { promessa, risolvi, rifiuta }
}

test('da soli: lo si dice, niente righe di persone né "Esci dal frigo", e si può invitare', () => {
  mostra()
  expect(sezione().getByText('Ci sei solo tu. Se inviti chi vive con te, vedete gli stessi prodotti e la stessa lista della spesa.')).toBeTruthy()
  expect(sezione().getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Il mio frigo Cambia nome', 'Le tue categorie'])
  expect(screen.queryByRole('button', { name: 'Esci dal frigo' })).toBeNull()
  expect(bottone('Invita una persona')).toBeTruthy()
  expect(screen.getByRole('button', { name: /^Anna/ }).textContent).toContain('anna@prova.test')
})
test('l\'ordine della pagina e le voci dell\'account', () => {
  mostra()
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Il tuo frigo', 'Prodotti buttati', 'Il tuo account'])
  const account = within(screen.getByRole('region', { name: 'Il tuo account' }))
  expect(account.getByRole('link', { name: 'Cambia password' }).getAttribute('href')).toBe('/profilo/password')
  expect(account.getByRole('button', { name: /^Scarica i miei dati/ }).textContent).toContain('Prodotti, spesa, consumi e sprechi')
  expect(account.getByRole('link', { name: 'Fonti e licenze' }).getAttribute('href')).toBe('/profilo/licenze')
  expect(account.getByRole('link', { name: 'Elimina account' }).getAttribute('href')).toBe('/profilo/elimina')
  expect(sezione().getByRole('link', { name: 'Le tue categorie' }).getAttribute('href')).toBe('/profilo/categorie')
})
test('da proprietaria: di me "Tu, proprietario" e non mi apro; gli altri si possono rimuovere', () => {
  mostra(casa([ANNA, BRUNO]))
  expect(sezione().getByText('Tu, proprietario')).toBeTruthy()
  expect(sezione().queryByRole('button', { name: /Anna/ })).toBeNull()
  expect(sezione().getByRole('button', { name: 'Bruno Rimuovi dal frigo' })).toBeTruthy()
  expect(screen.queryByText(/Ci sei solo tu/)).toBeNull()
})
test('da ospite: si legge soltanto, con il nome di chi può invitare', () => {
  mostra(ospite())
  expect(sezione().getByText('Proprietario')).toBeTruthy()
  expect(sezione().getByText('Tu')).toBeTruthy()
  expect(sezione().getByText('Per invitare o togliere qualcuno chiedi a Bruno.')).toBeTruthy()
  expect(sezione().getAllByRole('button').map((b) => b.textContent)).toEqual(['Esci dal frigo'])
  expect(sezione().getByText('Il mio frigo')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Invita una persona' })).toBeNull()
})
test('frigo al completo: lo si dice e non si invita', () => {
  mostra(casa([ANNA, ...Array.from({ length: 9 }, (_, i) => persona(`p${i}`, `P${i}`))]))
  expect(sezione().getByText('Il frigo è al completo: al massimo 10 persone.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Invita una persona' })).toBeNull()
})
test('in lettura si aspetta; con un errore si riprova; le categorie si raggiungono comunque', async () => {
  rete.lettura.frigo = undefined
  const { user, rerender } = mostra()
  expect(sezione().getByRole('status').textContent).toBe('Un momento.')
  expect(sezione().getByRole('link', { name: 'Le tue categorie' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Invita una persona' })).toBeNull()
  const riprova = vi.fn()
  rete.lettura = { frigo: undefined, errore: new ErroreDati('rete'), riprova }
  rerender(albero())
  expect(sezione().getByRole('alert').textContent).toContain('Non riesco a collegarmi')
  expect(sezione().getByRole('link', { name: 'Le tue categorie' })).toBeTruthy()
  await user.click(sezione().getByRole('button', { name: 'Riprova' }))
  expect(riprova).toHaveBeenCalledOnce()
})

test('il mio nome: vuoto non va, poi si salva pulito e si avvisa', async () => {
  const { user } = mostra()
  await user.click(screen.getByRole('button', { name: /^Anna/ }))
  expect(screen.getByRole('dialog', { name: 'Il tuo nome' })).toBeTruthy()
  const campo = finestra().getByLabelText<HTMLInputElement>('Nome')
  expect(campo.value).toBe('Anna')
  expect(campo.getAttribute('autocomplete')).toBe('off')
  await user.clear(campo)
  await user.type(campo, '   ')
  await user.click(bottone('Salva'))
  expect(finestra().getByText('Scrivi un nome')).toBeTruthy()
  expect(rete.rinominaPersona).not.toHaveBeenCalled()
  await user.clear(campo)
  await user.type(campo, '  Anna   Rosa ')
  await user.click(bottone('Salva'))
  await chiusa()
  expect(rete.rinominaPersona).toHaveBeenCalledExactlyOnceWith('Anna Rosa')
  await detto('Ora ti chiami Anna Rosa')
})
test('nome uguale a prima: chiude e basta', async () => {
  const { user } = mostra()
  await user.click(screen.getByRole('button', { name: /^Anna/ }))
  await user.click(bottone('Salva'))
  await chiusa()
  expect(rete.rinominaPersona).not.toHaveBeenCalled()
  await detto('')
})
test('il nome del frigo: errore accanto, poi si riprova; due invii ne fanno uno solo', async () => {
  const primo = inSospeso<undefined>()
  rete.rinominaFrigorifero.mockReturnValueOnce(primo.promessa)
  const { user } = mostra()
  await user.click(sezione().getByRole('button', { name: /^Il mio frigo/ }))
  expect(screen.getByRole('dialog', { name: 'Il nome del frigo' })).toBeTruthy()
  const campo = finestra().getByLabelText('Nome')
  await user.clear(campo)
  await user.type(campo, 'Casa al mare{Enter}{Enter}')
  await user.click(bottone('Un momento…'))
  expect(rete.rinominaFrigorifero).toHaveBeenCalledOnce()
  await act(() => { primo.rifiuta(new ErroreDati('proprietario')); return Promise.resolve() })
  expect(finestra().getByRole('alert').textContent).toBe('Può farlo solo il proprietario del frigo.')
  await user.click(bottone('Salva'))
  await chiusa()
  expect(rete.rinominaFrigorifero).toHaveBeenLastCalledWith('Casa al mare')
  await detto('Ora il frigo si chiama Casa al mare')
})

test('rimuovere: si spiega, errore e nuovo tentativo, due tocchi una chiamata sola', async () => {
  const primo = inSospeso<undefined>()
  rete.rimuoviPersona.mockReturnValueOnce(primo.promessa)
  const { user } = mostra(casa([ANNA, BRUNO]))
  await user.click(sezione().getByRole('button', { name: /Bruno/ }))
  expect(finestra().getByRole('heading', { name: 'Rimuovi Bruno dal frigo?' })).toBeTruthy()
  expect(finestra().getByText('Non vedrà più questi prodotti e riceverà un frigo nuovo e vuoto. Ciò che ha aggiunto resta qui. Gli inviti non ancora usati smettono di valere: per rientrare ne serve uno nuovo.')).toBeTruthy()
  await user.dblClick(bottone('Rimuovi'))
  expect(rete.rimuoviPersona).toHaveBeenCalledExactlyOnceWith('b')
  expect(bottone('Un momento…')).toBeTruthy()
  await act(() => { primo.rifiuta(new ErroreDati('rete')); return Promise.resolve() })
  expect(finestra().getByRole('alert').textContent).toContain('Non riesco a collegarmi')
  await user.click(bottone('Rimuovi'))
  await chiusa()
  await detto('Bruno non è più nel frigo')
})
test('rimuovere: se intanto l\'elenco cambia la finestra resta com\'era, e annullare non fa niente', async () => {
  const { user, rerender } = mostra(casa([ANNA, BRUNO]))
  await user.click(sezione().getByRole('button', { name: /Bruno/ }))
  rete.lettura.frigo = casa([ANNA])
  rerender(albero())
  expect(finestra().getByRole('heading', { name: 'Rimuovi Bruno dal frigo?' })).toBeTruthy()
  await user.click(bottone('Annulla'))
  await chiusa()
  expect(rete.rimuoviPersona).not.toHaveBeenCalled()
})

test('uscire da proprietaria: dice chi diventa proprietario, anche se l\'elenco cambia', async () => {
  const uscita = inSospeso<'ok'>()
  rete.esciDalFrigo.mockReturnValue(uscita.promessa)
  const { user, rerender } = mostra(casa([ANNA, BRUNO, CARLA]))
  await user.click(bottone('Esci dal frigo'))
  expect(finestra().getByRole('heading', { name: 'Esci dal frigo condiviso?' })).toBeTruthy()
  expect(finestra().getByText('Il tuo account resta. I prodotti restano a chi c\'è dentro; tu riparti da un frigo nuovo e vuoto; per tornare serve un invito.')).toBeTruthy()
  expect(finestra().getByText('Bruno diventa proprietario.')).toBeTruthy()
  await user.dblClick(finestra().getByRole('button', { name: 'Esci dal frigo' }))
  expect(rete.esciDalFrigo).toHaveBeenCalledOnce()
  // Uscendo le letture si azzerano: la finestra non deve sparire né rompersi.
  rete.lettura.frigo = undefined
  rerender(albero())
  expect(finestra().getByText('Bruno diventa proprietario.')).toBeTruthy()
  await act(() => { uscita.risolvi('ok'); return Promise.resolve() })
  await chiusa()
  await detto('Ora hai un frigo nuovo')
})
test('uscire da ospite: nessun passaggio di ruolo; se non c\'è più nessuno lo si dice', async () => {
  rete.esciDalFrigo.mockResolvedValue('solo')
  const { user } = mostra(ospite())
  await user.click(bottone('Esci dal frigo'))
  expect(finestra().queryByText(/diventa proprietario/)).toBeNull()
  await user.click(finestra().getByRole('button', { name: 'Esci dal frigo' }))
  await chiusa()
  await detto('Nel frigo ci sei solo tu')
})
test('uscire: l\'errore si legge nella finestra e si riprova', async () => {
  rete.esciDalFrigo.mockRejectedValueOnce(new ErroreDati('server')).mockResolvedValue('ok')
  const { user } = mostra(ospite())
  await user.click(bottone('Esci dal frigo'))
  await user.click(finestra().getByRole('button', { name: 'Esci dal frigo' }))
  expect(finestra().getByRole('alert').textContent).toBe('Qualcosa non ha funzionato. Riprova tra poco.')
  await user.click(finestra().getByRole('button', { name: 'Esci dal frigo' }))
  await chiusa()
})

test('invitare: apre la finestra dell\'invito', async () => {
  const { user } = mostra()
  await user.click(bottone('Invita una persona'))
  expect(await screen.findByRole('dialog', { name: 'Invita una persona' })).toBeTruthy()
  expect(rete.creaInvito).toHaveBeenCalled()
})

test('scaricare: un file json con la data di oggi, una lettura sola, e l\'indirizzo si libera più tardi', async () => {
  const crea = vi.fn<(file: Blob) => string>(() => 'blob:dati'), libera = vi.fn()
  Object.assign(URL, { createObjectURL: crea, revokeObjectURL: libera })
  const scaricati: [string, string][] = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { scaricati.push([this.download, this.href]) })
  const dati = inSospeso<string>()
  rete.leggiMieiDati.mockReturnValue(dati.promessa)
  mostra()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    const user = userEvent.setup({ advanceTimers: (ms) => { vi.advanceTimersByTime(ms) } })
    await user.dblClick(bottone(/^Scarica i miei dati/))
    expect(rete.leggiMieiDati).toHaveBeenCalledOnce()
    await act(() => { dati.risolvi('{"nome":"Anna"}'); return Promise.resolve() })
    expect(scaricati).toEqual([[`il-mio-frigo-${oggi()}.json`, 'blob:dati']])
    const file = crea.mock.calls[0]?.[0]
    expect(file?.type).toBe('application/json')
    await detto('Dati scaricati')
    expect(libera).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(libera).toHaveBeenCalledExactlyOnceWith('blob:dati')
  } finally { vi.useRealTimers() }
})
test('scaricare: l\'errore si legge nella sezione account, e al nuovo tentativo sparisce', async () => {
  Object.assign(URL, { createObjectURL: () => 'blob:dati', revokeObjectURL: () => {} })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  rete.leggiMieiDati.mockRejectedValueOnce(new ErroreDati('rete')).mockResolvedValue('{}')
  const { user } = mostra()
  const account = within(screen.getByRole('region', { name: 'Il tuo account' }))
  await user.click(bottone(/^Scarica i miei dati/))
  expect(account.getByRole('alert').textContent).toContain('Non riesco a collegarmi')
  await user.click(bottone(/^Scarica i miei dati/))
  await detto('Dati scaricati')
  expect(account.getByRole('alert').textContent).toBe('')
})

test('"Esci" esce da qui; "Esci da tutti i dispositivi" dice se non ci riesce', async () => {
  rete.esci.mockImplementation((dove: string) => Promise.resolve(dove === 'ovunque' ? new ErroreDati('rete') : null))
  const { user } = mostra()
  await user.click(bottone('Esci da tutti i dispositivi'))
  expect(screen.getByRole('alert').textContent).toContain('Non riesco a collegarmi')
  await user.click(bottone('Esci'))
  expect(rete.esci).toHaveBeenLastCalledWith('qui')
})
const senzaRete = () => { act(() => { onlineManager.setOnline(false) }) }
const spento = (nome: string, dove = screen as Pick<typeof screen, 'getByRole'>) => {
  const b = dove.getByRole<HTMLButtonElement>('button', { name: nome })
  return [b.disabled, document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent]
}
const MOTIVO = 'Senza rete puoi solo guardare.', ASPETTA = 'Manca la rete: aspetta che torni.'
test('senza rete: ciò che scrive si spegne e il motivo è in alto, una volta sola; "Esci" no', () => {
  mostra(casa([ANNA, BRUNO]))
  senzaRete()
  for (const nome of ['Invita una persona', 'Esci da tutti i dispositivi']) expect([nome, ...spento(nome)]).toEqual([nome, true, MOTIVO])
  const motivo = screen.getByText(MOTIVO)
  expect(motivo.previousElementSibling?.tagName).toBe('HEADER')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Esci' }).disabled).toBe(false)
})
test('senza rete le righe si aprono lo stesso: dentro il pulsante è spento e dice perché', async () => {
  const { user } = mostra(casa([ANNA, BRUNO]))
  senzaRete()
  for (const [riga, pulsante] of [['Anna anna@prova.test', 'Salva'], ['Il mio frigo Cambia nome', 'Salva'], ['Bruno Rimuovi dal frigo', 'Rimuovi']] as const) {
    await user.click(screen.getByRole('button', { name: riga }))
    expect([riga, ...spento(pulsante, finestra())]).toEqual([riga, true, ASPETTA])
    await user.click(finestra().getByRole('button', { name: 'Annulla' }))
    await chiusa()
  }
})
test('la rete cade con la domanda aperta: non si esce dal frigo', async () => {
  const { user } = mostra(ospite())
  await user.click(bottone('Esci dal frigo'))
  senzaRete()
  expect(spento('Esci dal frigo', finestra())).toEqual([true, ASPETTA])
})
test('senza rete una sezione mai letta dice solo quando si vedrà; una già letta resta com\'è', () => {
  const RETE = new ErroreDati('rete'), POI = 'Si vede quando torna la rete.'
  rete.lettura = { frigo: undefined, errore: RETE, riprova: () => {} }
  rete.sprechi = { righe: undefined, errore: RETE }
  const { rerender } = mostra()
  const sprechi = () => within(screen.getByRole('region', { name: 'Prodotti buttati' }))
  expect(sprechi().getByRole('button', { name: 'Riprova' })).toBeTruthy()
  senzaRete()
  for (const s of [sezione(), sprechi()]) {
    expect(s.getByText(POI)).toBeTruthy()
    expect([s.queryByRole('alert'), s.queryByRole('status'), s.queryByRole('button', { name: 'Riprova' })]).toEqual([null, null, null])
  }
  rete.lettura = { ...rete.lettura, frigo: casa([ANNA, BRUNO]) }
  rete.sprechi = { righe: [], errore: RETE }
  rerender(albero())
  expect(screen.queryByText(POI)).toBeNull()
  expect(screen.queryByText(/Non riesco a collegarmi/)).toBeNull()
  expect(sprechi().getByText(/^Ancora niente da mostrare/)).toBeTruthy()
  expect(sezione().getByRole('button', { name: /^Bruno/ })).toBeTruthy()
})
test('"Esci" senza rete: prima lo chiede, perché poi non si rientra', async () => {
  const { user } = mostra()
  senzaRete()
  await user.click(bottone('Esci'))
  expect(rete.esci).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog', { name: 'Esci senza rete?' })).toBeTruthy()
  expect(finestra().getByRole('heading', { name: 'Esci senza rete?' })).toBeTruthy()
  expect(finestra().getByText('Per rientrare serve la rete: fino ad allora non vedi più il frigo.')).toBeTruthy()
  await user.click(finestra().getByRole('button', { name: 'Annulla' }))
  await chiusa()
  expect(rete.esci).not.toHaveBeenCalled()
  await user.click(bottone('Esci'))
  await user.click(finestra().getByRole('button', { name: 'Esci' }))
  expect(rete.esci).toHaveBeenCalledExactlyOnceWith('qui')
})

test('la copia dalla 3.1 si trova solo se questo dispositivo ha i suoi dati', () => {
  const { unmount } = mostra()
  expect(screen.queryByRole('link', { name: /3\.1/ })).toBeNull()
  unmount()
  localStorage.setItem('frigo-v1', JSON.stringify({ items: [{ id: 'p', name: 'Latte', exp: '2099-01-01' }], shop: [{ id: 's', name: 'Pane' }, { id: 't', name: 'Sale' }] }))
  mostra()
  const voce = screen.getByRole('link', { name: /Copia i prodotti della 3\.1/ })
  expect(voce.textContent).toContain('1 prodotto e 2 voci di spesa su questo dispositivo')
  expect(voce.getAttribute('href')).toBe('/importa')
})
