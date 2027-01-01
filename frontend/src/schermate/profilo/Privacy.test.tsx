import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { Privacy, PrivacyDaFuori } from './Privacy.tsx'

afterEach(() => { vi.unstubAllEnvs() })
const apri = (pagina = <Privacy />) => render(<MemoryRouter>{pagina}</MemoryRouter>)
const sezione = (name: string) => within(screen.getByRole('region', { name }))
const link = (s: ReturnType<typeof sezione>, name: RegExp) => s.getByRole('link', { name }).getAttribute('href')

test('dice che cosa si salva, chi lo tratta, quanto resta e i diritti di chi usa l\'app', () => {
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', '')
  apri()
  expect(screen.getAllByRole('heading', { level: 2 }).map((x) => x.textContent)).toEqual(['Che cosa si salva', 'A che cosa serve', 'Chi li vede', 'Dove stanno', 'Su questo dispositivo', 'Per quanto tempo', 'I tuoi diritti', 'Contatto'])
  const dove = sezione('Dove stanno')
  expect(dove.getAllByRole('link').map((a) => (a as HTMLAnchorElement).hostname)).toEqual(['supabase.com', 'docs.github.com', 'policies.google.com', 'world.openfoodfacts.org'])
  expect(link(sezione('I tuoi diritti'), /Garante/)).toBe('https://www.garanteprivacy.it/')
})
test('Cloudflare compare solo se il controllo anti-bot è acceso', () => {
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', '')
  const { unmount } = apri()
  expect(screen.queryByText(/Cloudflare/)).toBeNull()
  unmount()
  vi.stubEnv('VITE_TURNSTILE_CHIAVE', 'x')
  apri()
  expect(link(sezione('Dove stanno'), /Cloudflare/)).toBe('https://www.cloudflare.com/privacypolicy/')
})
test('il contatto: nome ed email di chi gestisce l\'app', () => {
  vi.stubEnv('VITE_TITOLARE', 'Nome di Prova')
  vi.stubEnv('VITE_CONTATTO', 'frigo@example.com')
  apri()
  expect(sezione('Contatto').getByText(/Nome di Prova/)).toBeTruthy()
  expect(link(sezione('Contatto'), /frigo@example\.com/)).toBe('mailto:frigo@example.com')
})
test('finché il contatto manca si rimanda al progetto, avvisando che lì è tutto pubblico', () => {
  vi.stubEnv('VITE_TITOLARE', '')
  vi.stubEnv('VITE_CONTATTO', '')
  apri()
  expect(link(sezione('Contatto'), /GitHub/)).toBe('https://github.com/AsjaAntonucci/il-mio-frigo/issues')
  expect(sezione('Contatto').getByText(/pubblico/)).toBeTruthy()
})
test('chi non ha ancora un account la legge e torna all\'iscrizione', () => {
  apri(<PrivacyDaFuori />)
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Torna a Crea account' }).getAttribute('href')).toBe('/iscriviti')
})
test('dice quanto restano le copie di sicurezza, e per scrivere non apre una scheda vuota', () => {
  apri()
  expect(screen.getByText(/copie di sicurezza.*30 giorni/)).toBeTruthy()
  const scrivi = screen.getByRole('link', { name: /frigo@example\.com/ })
  expect([scrivi.getAttribute('target'), scrivi.getAttribute('href')]).toEqual([null, 'mailto:frigo@example.com'])
})
