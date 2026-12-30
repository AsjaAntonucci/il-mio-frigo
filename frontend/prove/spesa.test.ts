import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { richieste } from '@/dati/richieste.ts'
import { aggiungiAllaSpesa, leggiSpesa, rimetti, segnaComprata, togliComprate, type VoceSpesa } from '@/dati/spesa.ts'
import { supabase } from '@/dati/supabase.ts'
import { ANTI_BOT, creaAccount, dispositivo } from './locale.ts'

let altro: SupabaseClient
beforeAll(async () => {
  const anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  expect((await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })).error).toBeNull()
})
beforeEach(async () => { await altro.from('spesa').delete().neq('nome', ''); richieste.clear() })
afterEach(() => { vi.unstubAllGlobals() })
const nomi = async () => (await leggiSpesa()).map((v) => (v.comprata ? `(${v.nome})` : v.nome))
const caricata = async () => { const v = await leggiSpesa(); richieste.setQueryData(['spesa', 'anna'], v); return v }
const memoria = () => richieste.getQueryData<VoceSpesa[]>(['spesa', 'anna'])

test('si aggiunge in cima, con la maiuscola; un doppione no, comunque sia scritto', async () => {
  expect(await aggiungiAllaSpesa('  pane   integrale ')).toBe('aggiunta')
  expect(await aggiungiAllaSpesa('caffè', 'caffe')).toBe('aggiunta')
  expect(await leggiSpesa()).toMatchObject([{ nome: 'Caffè', categoria: 'caffe', comprata: false }, { nome: 'Pane integrale' }])
  expect(await aggiungiAllaSpesa('PANE integrale')).toBe('gia_in_lista')
  expect(await aggiungiAllaSpesa('caffe')).toBe('gia_in_lista')
  expect(await nomi()).toEqual(['Caffè', 'Pane integrale'])
})
test('se era tra le prese torna da prendere, senza una seconda riga', async () => {
  await aggiungiAllaSpesa('Latte')
  const [latte] = await caricata()
  await segnaComprata(latte?.id ?? '', true)
  expect(await nomi()).toEqual(['(Latte)'])
  expect(memoria()).toMatchObject([{ comprata: true }])
  expect(await aggiungiAllaSpesa('latte')).toBe('aggiunta')
  expect(await nomi()).toEqual(['Latte'])
})
test('"Togli le prese" toglie solo quelle, e si possono rimettere', async () => {
  for (const n of ['Uno', 'Due', 'Tre']) await aggiungiAllaSpesa(n)
  const voci = await caricata()
  for (const v of voci.slice(0, 2)) await segnaComprata(v.id, true)
  const tolte = await togliComprate()
  expect(tolte.map((v) => v.nome).sort()).toEqual(['Due', 'Tre'])
  expect(await nomi()).toEqual(['Uno'])
  await rimetti(tolte)
  await rimetti(tolte) // una risposta persa non le raddoppia
  expect((await nomi()).sort()).toEqual(['(Due)', '(Tre)', 'Uno'])
})
test('300 voci: la lista è piena, e quella nuova non resta sullo schermo', async () => {
  expect((await altro.from('spesa').insert(Array.from({ length: 300 }, (_, i) => ({ id: randomUUID(), nome: `Voce ${i}` })))).error).toBeNull()
  await caricata()
  await expect(aggiungiAllaSpesa('Una di troppo')).rejects.toMatchObject({ message: 'La lista è piena: al massimo 300 voci.' })
  expect(memoria()).toHaveLength(300)
})
test('senza rete: la voce non resta, la spunta torna com\'era', async () => {
  await aggiungiAllaSpesa('Latte')
  const [latte] = await caricata()
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(aggiungiAllaSpesa('Pane')).rejects.toMatchObject({ tipo: 'rete' })
  await expect(segnaComprata(latte?.id ?? '', true)).rejects.toMatchObject({ tipo: 'rete' })
  await expect(togliComprate()).rejects.toMatchObject({ tipo: 'rete' })
  expect(memoria()).toEqual([latte])
})
test('due tocchi veloci: vale l\'ultimo, anche se la prima risposta è lenta', async () => {
  await aggiungiAllaSpesa('Latte')
  const [latte] = await caricata(), vera = fetch, id = latte?.id ?? ''
  let n = 0
  vi.stubGlobal('fetch', async (...x: Parameters<typeof fetch>) => { if (n++ === 0) await new Promise((f) => setTimeout(f, 300)); return vera(...x) })
  await Promise.all([segnaComprata(id, true), segnaComprata(id, false)])
  expect(await nomi()).toEqual(['Latte'])
})
test('una voce senza categoria, scritta da un\'altra versione, si legge', async () => {
  await altro.from('spesa').insert({ id: randomUUID(), nome: 'Boh', categoria: null })
  expect(await leggiSpesa()).toMatchObject([{ nome: 'Boh', categoria: 'altro' }])
})
