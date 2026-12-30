import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { leggiArticoli, salvaArticolo } from '@/dati/articoli.ts'
import { ErroreDati } from '@/dati/errori.ts'
import { supabase } from '@/dati/supabase.ts'
import type { DatiArticolo } from '@/dominio/articolo.ts'
import { ANTI_BOT, creaAccount, dispositivo, metti, type Persona, riga, SUPABASE } from './locale.ts'

let anna: Persona, altro: SupabaseClient
const latte = (dati: Partial<DatiArticolo> = {}): DatiArticolo & { id: string } => ({
  id: randomUUID(), codice: null, nome: 'Latte', marca: '', descrizione: '', categoria: 'latte', icona: null, formato: '',
  quantita: 1, posto: 'frigo', scadenza: '2027-01-02', stimata: false, ...dati,
})

beforeAll(async () => {
  expect(import.meta.env.VITE_SUPABASE_URL).toBe(SUPABASE)
  anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  const { error } = await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })
  expect(error).toBeNull()
})
beforeEach(async () => { await altro.from('articolo').delete().neq('nome', '') })
afterEach(() => { vi.unstubAllGlobals() })

test('salvare un prodotto nuovo e rileggerlo', async () => {
  const a = latte({ marca: 'Granarolo', quantita: 2 })
  expect(await salvaArticolo(a)).toEqual({ esito: 'ok' })
  expect(await leggiArticoli()).toEqual([expect.objectContaining({ ...a, versione: 1 })])
})
test('ripetere un salvataggio non crea doppioni', async () => {
  const a = latte()
  await salvaArticolo(a)
  expect(await salvaArticolo(a)).toEqual({ esito: 'ok' })
  expect(await leggiArticoli()).toHaveLength(1)
})
test('risposta persa, poi nome corretto e nuovo tentativo: vale la correzione', async () => {
  const a = latte()
  await salvaArticolo(a)
  expect(await salvaArticolo({ ...a, nome: 'Latte intero' })).toEqual({ esito: 'ok' })
  expect((await leggiArticoli()).map((x) => x.nome)).toEqual(['Latte intero'])
})
test('modifica con la versione giusta', async () => {
  const a = latte()
  await salvaArticolo(a)
  expect(await salvaArticolo({ ...a, quantita: 3 }, 1)).toEqual({ esito: 'ok' })
  expect(await leggiArticoli()).toEqual([expect.objectContaining({ quantita: 3, versione: 2 })])
})
test("se un altro l'ha cambiato nel frattempo non si sovrascrive: tornano i valori attuali", async () => {
  const a = latte()
  await salvaArticolo(a)
  await altro.from('articolo').update({ nome: 'Latte di Bruno' }).eq('id', a.id)
  expect(await salvaArticolo({ ...a, quantita: 3 }, 1)).toEqual({ esito: 'conflitto', attuale: expect.objectContaining({ nome: 'Latte di Bruno', quantita: 1, versione: 2 }) as unknown })
  expect((await leggiArticoli())[0]?.nome).toBe('Latte di Bruno')
})
test('modifica ripetuta dopo una risposta persa: non è un conflitto con sé stessi', async () => {
  const a = latte()
  await salvaArticolo(a)
  await salvaArticolo({ ...a, quantita: 3 }, 1)
  expect(await salvaArticolo({ ...a, quantita: 3 }, 1)).toEqual({ esito: 'ok' })
})
test("se nel frattempo un altro l'ha tolto, lo dice e non lo ricrea", async () => {
  const a = latte()
  await salvaArticolo(a)
  await altro.from('articolo').delete().eq('id', a.id)
  expect(await salvaArticolo({ ...a, quantita: 3 }, 1)).toEqual({ esito: 'eliminato' })
  expect(await leggiArticoli()).toEqual([])
})
test('dati non validi: si fermano prima di partire', async () => {
  const rete = vi.fn(fetch)
  vi.stubGlobal('fetch', rete)
  await expect(salvaArticolo(latte({ quantita: 100 }))).rejects.toThrow()
  expect(rete).not.toHaveBeenCalled()
})
test("categoria di un'app più nuova: si conserva, senza perdere l'elenco", async () => {
  await metti(altro, [riga({ nome: 'Novità', categoria: 'futura', scadenza: '2027-01-02' }), riga({ nome: 'Uova', categoria: 'uova', scadenza: '2027-01-03' })])
  await altro.from('articolo').update({ icona: 'futura' }).eq('nome', 'Novità')
  expect((await leggiArticoli()).map((a) => [a.nome, a.categoria, a.icona])).toEqual([['Novità', 'futura', 'futura'], ['Uova', 'uova', null]])
})
test("di un'altra persona non si vede e non si tocca nulla", async () => {
  const bruno = (await dispositivo(await creaAccount())).db, suo = riga({ nome: 'Di Bruno', scadenza: '2027-01-02' })
  await metti(bruno, [suo])
  expect(await leggiArticoli()).toEqual([])
  expect(await salvaArticolo(latte({ id: suo.id } as object))).toEqual({ esito: 'eliminato' })
  expect((await bruno.from('articolo').select('nome')).data).toEqual([{ nome: 'Di Bruno' }])
})
test('frigo pieno: messaggio chiaro', async () => {
  await metti(altro, Array.from({ length: 1000 }, (_, i) => riga({ nome: `P${i}`, scadenza: '2027-01-02' })))
  await expect(salvaArticolo(latte())).rejects.toThrow('Il frigo è pieno: al massimo 1000 prodotti.')
  expect(await leggiArticoli()).toHaveLength(1000)
})
test('senza rete: errore di rete, non un generico', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  const errore = await leggiArticoli().catch((e: unknown) => e)
  expect(errore).toBeInstanceOf(ErroreDati)
  expect(errore).toMatchObject({ tipo: 'rete', message: 'Non riesco a collegarmi. Controlla la rete e riprova.' })
})
