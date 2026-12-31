import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, expect, test } from 'vitest'
import { leggiSprechi } from '@/dati/sprechi.ts'
import { supabase } from '@/dati/supabase.ts'
import { oggi } from '@/dominio/date.ts'
import { ANTI_BOT, creaAccount, dispositivo, metti, riga } from './locale.ts'

let altro: SupabaseClient
const OGGI = oggi()
beforeAll(async () => {
  const anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  expect((await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })).error).toBeNull()
})
const butta = async (articolo: string, quanti: number) => { expect((await altro.rpc('registra_esito', { p_id: randomUUID(), p_articolo: articolo, p_esito: 'buttato', p_quantita: quanti })).error).toBeNull() }

test('i movimenti del proprio frigo, con la categoria del prodotto', async () => {
  expect(await leggiSprechi(OGGI)).toEqual([])
  const r = riga({ nome: 'Latte', categoria: 'latte', quantita: 3, scadenza: OGGI })
  await metti(altro, [r])
  const { data } = await altro.from('articolo').select('id').single<{ id: string }>()
  await butta(data?.id ?? '', 2)
  expect(await leggiSprechi(OGGI)).toEqual([{ esito: 'buttato', quantita: 2, quando: OGGI, categoria: 'latte' }])
})
test('più di 1000 movimenti: il server ne dà 1000 alla volta, si leggono tutti', async () => {
  await altro.from('articolo').delete().neq('nome', '')
  await metti(altro, Array.from({ length: 11 }, (_, i) => riga({ nome: `P${i}`, quantita: 99, scadenza: OGGI })))
  const { data } = await altro.from('articolo').select('id').overrideTypes<{ id: string }[], { merge: false }>()
  for (const { id } of data ?? []) await Promise.all(Array.from({ length: 95 }, () => butta(id, 1)))
  expect(await leggiSprechi(OGGI)).toHaveLength(11 * 95 + 1)
}, 60_000)
