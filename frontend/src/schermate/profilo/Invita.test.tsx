import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useSyncExternalStore } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Frigorifero, Invito } from '@/dati/frigorifero.ts'
import { ErroreDati } from '@/dati/errori.ts'
import { Invita } from './Invita.tsx'

const rete = vi.hoisted(() => ({
  crea: vi.fn<() => Promise<Invito>>(), ogni: vi.fn<(ms?: number) => void>(),
  frigo: undefined as Frigorifero | undefined, ascolta: new Set<() => void>(),
}))
vi.mock('@/dati/frigorifero.ts', () => ({
  PERSONE_MASSIME: 10,
  creaInvito: rete.crea,
  linkInvito: (codice: string) => `https://esempio.test/#/invito/${codice}`,
  useFrigorifero: (ogni?: number) => {
    rete.ogni(ogni)
    const frigo = useSyncExternalStore((f) => { rete.ascolta.add(f); return () => { rete.ascolta.delete(f) } }, () => rete.frigo)
    return { frigo, errore: null, riprova: () => {} }
  },
}))

const persona = (nome: string) => ({ id: nome, nome, proprietario: nome === 'Anna', io: nome === 'Anna' })
const frigoCon = (...nomi: string[]): Frigorifero => ({ nome: 'Casa', mio: true, persone: nomi.map(persona) })
const cambia = (f: Frigorifero) => { act(() => { rete.frigo = f; for (const a of rete.ascolta) a() }) }
const invito = (lettera: string): Invito => ({ codice: lettera.repeat(64), scade: '2027-01-01T00:00:00Z' })
const link = (lettera: string) => `https://esempio.test/#/invito/${lettera.repeat(64)}`
const rimandata = <T,>() => {
  let risolvi!: (v: T) => void, rifiuta!: (e: unknown) => void
  const promessa = new Promise<T>((a, b) => { risolvi = a; rifiuta = b })
  return { promessa, risolvi, rifiuta }
}
const condivisione = (fa: (x?: ShareData) => Promise<void>) => {
  const share = vi.fn(fa)
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  return share
}

beforeEach(() => {
  onlineManager.setOnline(true)
  rete.frigo = frigoCon('Anna')
  rete.crea.mockReset().mockResolvedValueOnce(invito('a')).mockResolvedValueOnce(invito('b'))
  rete.ogni.mockReset()
})
afterEach(() => { Reflect.deleteProperty(navigator, 'share') })

function apri(onChiudi = vi.fn(), frigo = frigoCon('Anna')) {
  rete.frigo = frigo
  const user = userEvent.setup(), client = new QueryClient({ defaultOptions: { queries: { networkMode: 'always' } } })
  const scrivi = vi.spyOn(navigator.clipboard, 'writeText')
  const albero = (aperta: boolean) => <StrictMode><QueryClientProvider client={client}>{aperta && <Invita frigo={frigo} onChiudi={onChiudi} />}</QueryClientProvider></StrictMode>
  const vista = render(albero(true))
  return { user, scrivi, onChiudi, mostra: (aperta: boolean) => { vista.rerender(albero(aperta)) } }
}
const bottone = (name: string) => screen.getByRole('button', { name })
const codice = () => screen.findByRole('img', { name: "Codice QR dell'invito" })

test('in lettura lo dice, poi il codice; un solo invito per apertura, uno nuovo alla successiva', async () => {
  const { mostra } = apri()
  expect(screen.getByRole('dialog', { name: 'Invita una persona' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Invita una persona' })).toBe(document.activeElement)
  expect(screen.getByText('Falle inquadrare questo codice con la fotocamera, oppure mandale il link. Vale 24 ore e per una persona sola.')).toBeTruthy()
  expect(screen.getByText("Preparo l'invito.").getAttribute('role')).toBe('status')
  expect(screen.queryByRole('button', { name: 'Copia link' })).toBeNull()
  await codice()
  expect(rete.crea).toHaveBeenCalledTimes(1)
  expect(rete.ogni).toHaveBeenCalledWith(4000)
  act(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('online')) })
  cambia(frigoCon('Anna'))
  expect(rete.crea).toHaveBeenCalledTimes(1)
  mostra(false)
  await act(() => new Promise((r) => setTimeout(r, 5)))
  mostra(true)
  await codice()
  expect(rete.crea).toHaveBeenCalledTimes(2)
})

test('errore: frase nostra, e Riprova, anche toccato due volte, chiede un invito solo', async () => {
  const attesa = rimandata<Invito>()
  rete.crea.mockReset().mockRejectedValueOnce(new ErroreDati('rete')).mockReturnValueOnce(attesa.promessa)
  const { user } = apri()
  expect((await screen.findByRole('alert')).textContent).toBe('Non riesco a collegarmi. Controlla la rete e riprova.')
  await user.dblClick(bottone('Riprova'))
  expect(rete.crea).toHaveBeenCalledTimes(2)
  await act(async () => { attesa.risolvi(invito('a')); await attesa.promessa })
  await codice()
})

test('senza condivisione: Copia link, il messaggio sta nella finestra e si ridà a ogni copia', async () => {
  const { user, scrivi } = apri()
  await codice()
  expect(screen.queryByRole('button', { name: 'Condividi' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Copia il link' })).toBeNull()
  await user.click(bottone('Copia link'))
  expect(scrivi).toHaveBeenCalledWith(link('a'))
  const primo = screen.getByText('Link copiato.')
  expect(primo.closest('[role="status"]')?.closest('dialog')).toBeTruthy()
  await user.click(bottone('Copia link'))
  expect(screen.getByText('Link copiato.')).not.toBe(primo)
  expect(screen.queryByRole('textbox')).toBeNull()
})

test('copia non riuscita: il link da selezionare a mano', async () => {
  const { user, scrivi } = apri()
  await codice()
  scrivi.mockRejectedValueOnce(new Error('vietato'))
  await user.click(bottone('Copia link'))
  expect(screen.getByRole('alert').textContent).toBe('Non riesco a copiarlo. Selezionalo e copialo a mano.')
  const campo = screen.getByRole<HTMLInputElement>('textbox', { name: "Link dell'invito" })
  expect(campo.readOnly).toBe(true)
  expect(campo.value).toBe(link('a'))
  await user.click(campo)
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, campo.value.length])
  expect(screen.queryByText('Link copiato.')).toBeNull()
})

test('con la condivisione: Condividi manda il link, una volta sola, e annullare non è un errore', async () => {
  const attesa = rimandata<undefined>(), share = condivisione(() => attesa.promessa)
  const { user, scrivi } = apri()
  await codice()
  await user.dblClick(bottone('Condividi'))
  expect(share).toHaveBeenCalledTimes(1)
  expect(share).toHaveBeenCalledWith({ title: 'Il mio frigo', text: "Entra nel mio frigo. L'invito vale 24 ore.", url: link('a') })
  await act(async () => { attesa.rifiuta(new DOMException('no', 'AbortError')); await attesa.promessa.catch(() => {}) })
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByText('Non riesco a copiarlo. Selezionalo e copialo a mano.')).toBeNull()
  share.mockResolvedValueOnce(undefined)
  await user.click(bottone('Condividi'))
  expect(share).toHaveBeenCalledTimes(2)
  await user.click(bottone('Copia il link'))
  expect(scrivi).toHaveBeenCalledWith(link('a'))
  expect(screen.getByText('Link copiato.')).toBeTruthy()
})

test('condivisione fallita: il link da copiare a mano', async () => {
  condivisione(() => Promise.reject(new DOMException('no', 'NotAllowedError')))
  const { user } = apri()
  await codice()
  await user.click(bottone('Condividi'))
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: "Link dell'invito" }).value).toBe(link('a'))
  expect(screen.getByRole('alert').textContent).toBe('Non riesco a copiarlo. Selezionalo e copialo a mano.')
})

test('arriva qualcuno: il codice sparisce; un altro invito riparte da chi c\'è ora', async () => {
  const { user } = apri()
  await codice()
  await user.click(bottone('Copia link'))
  cambia(frigoCon('Anna', 'Bruno'))
  const titolo = screen.getByRole('heading', { name: "Ora c'è anche Bruno" })
  expect(titolo).toBe(document.activeElement)
  expect(screen.getByText('Quel codice non vale più: ne serve uno per persona.')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.queryByText('Link copiato.')).toBeNull()
  // Se Bruno esce subito, il codice usato non torna.
  cambia(frigoCon('Anna'))
  expect(screen.queryByRole('img')).toBeNull()
  cambia(frigoCon('Anna', 'Bruno'))
  await user.click(bottone("Invita un'altra persona"))
  await codice()
  expect(rete.crea).toHaveBeenCalledTimes(2)
  expect(screen.queryByText('Link copiato.')).toBeNull()
  await user.click(bottone('Copia link'))
  expect(await navigator.clipboard.readText()).toBe(link('b'))
  cambia(frigoCon('Anna', 'Bruno', 'Carla'))
  expect(screen.getByRole('heading', { name: "Ora c'è anche Carla" })).toBeTruthy()
})

test('frigo al completo: resta solo Chiudi', async () => {
  const nove = ['Anna', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']
  const { user, onChiudi } = apri(vi.fn(), frigoCon(...nove))
  await codice()
  cambia(frigoCon(...nove, 'Luca'))
  expect(screen.getByRole('heading', { name: "Ora c'è anche Luca" })).toBeTruthy()
  expect(screen.queryByRole('button', { name: "Invita un'altra persona" })).toBeNull()
  await user.dblClick(bottone('Chiudi'))
  await waitFor(() => { expect(onChiudi).toHaveBeenCalledOnce() })
})

test('risposta tardiva: chiusa prima che l\'invito arrivi, non succede niente', async () => {
  const attesa = rimandata<Invito>()
  rete.crea.mockReset().mockReturnValueOnce(attesa.promessa)
  const { user, onChiudi, mostra } = apri()
  await user.click(bottone('Chiudi'))
  await waitFor(() => { expect(onChiudi).toHaveBeenCalledOnce() })
  mostra(false)
  await act(async () => { attesa.risolvi(invito('a')); await attesa.promessa })
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('senza rete il codice già pronto si manda lo stesso; un altro invito no', async () => {
  apri()
  await codice()
  act(() => { onlineManager.setOnline(false) })
  expect((bottone('Copia link') as HTMLButtonElement).disabled).toBe(false)
  cambia(frigoCon('Anna', 'Bruno'))
  expect((bottone("Invita un'altra persona") as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText('Senza rete puoi solo guardare.')).toBeTruthy()
})
