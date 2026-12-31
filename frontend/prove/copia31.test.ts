import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, expect, test } from 'vitest'
import { leggiArticoli } from '@/dati/articoli.ts'
import { copia31 } from '@/dati/copia31.ts'
import { leggiSpesa } from '@/dati/spesa.ts'
import { leggiSprechi } from '@/dati/sprechi.ts'
import { supabase } from '@/dati/supabase.ts'
import { oggi } from '@/dominio/date.ts'
import { type Dati31, leggi31 } from '@/dominio/importa31.ts'
import { ANTI_BOT, creaAccount, dispositivo } from './locale.ts'

let altro: SupabaseClient
beforeAll(async () => {
  const anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  expect((await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })).error).toBeNull()
})
const letti = (x: object): Dati31 => leggi31(JSON.stringify(x), oggi()) ?? expect.fail('niente da copiare')
const prodotto = (n: number, x: object = {}) => ({ id: `p${n}`, code: '', name: `Prodotto ${n}`, brand: '', food: 'altro', place: 'dispensa', qty: 1, exp: '2099-01-01', est: false, added: '2026-12-30', ...x })

test('tutto ciò che la conversione lascia passare entra nel database, anche il più strano', async () => {
  const dati = letti({
    items: [prodotto(1, { name: '🍎'.repeat(130), brand: 'à'.repeat(90) }), prodotto(2, { name: 'a\u0000b\u2028c\uD83C\u200B' }), prodotto(3, { id: undefined, code: '036000291452', qty: -1, place: '?' }), prodotto(4, { id: '🍎'.repeat(30), added: '2999-01-01' })],
    shop: [{ id: 'a', name: 'ß\t"\'\\' }, { id: 'b', name: 'İ'.repeat(90), done: true }, { id: 'c', name: '%_;--' }],
    log: [{ id: 'm', name: '\u0007Uova\uDC00', type: 'b', date: oggi() }],
  })
  expect(dati.scartati).toBe(0)
  expect(await copia31(dati)).toEqual({ prodotti: 4, spesa: 3, movimenti: 1 })
  expect((await leggiArticoli()).map((a) => a.nome).sort()).toEqual(dati.articoli.map((a) => a.nome).sort())
  expect((await leggiSpesa()).map((v) => v.nome)).toEqual(dati.spesa.map((v) => v.nome))
  expect(await leggiSprechi(oggi())).toEqual([{ esito: 'buttato', quantita: 1, quando: oggi(), categoria: 'uova' }])
  expect(await copia31(dati)).toEqual({ prodotti: 0, spesa: 0, movimenti: 0 })
})
test('500 prodotti insieme; se poi non ci stanno lo dice e non cambia niente', async () => {
  const quanti = async () => (await altro.from('articolo').select('id', { count: 'exact', head: true })).count
  const tanti = (da: number) => letti({ items: Array.from({ length: 500 }, (_, i) => prodotto(da + i)) })
  expect((await copia31(tanti(1000))).prodotti).toBe(500)
  expect(await quanti()).toBe(504)
  await expect(copia31(tanti(2000))).rejects.toMatchObject({ tipo: 'insieme' })
  expect(await quanti()).toBe(504)
})
