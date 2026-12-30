import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { creaCategoria, eliminaCategoria, leggiCategorie, rinominaCategoria } from '@/dati/categorie.tsx'
import { supabase } from '@/dati/supabase.ts'
import { ANTI_BOT, creaAccount, dispositivo, metti, riga } from './locale.ts'

let altro: SupabaseClient
const PAPPA = { nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 300 } as const
beforeAll(async () => {
  const anna = await creaAccount()
  altro = (await dispositivo(anna)).db
  expect((await supabase.auth.signInWithPassword({ email: anna.email, password: anna.password, options: { captchaToken: ANTI_BOT } })).error).toBeNull()
})
beforeEach(async () => { for (const c of await leggiCategorie()) await eliminaCategoria(c.chiave) })

test('creare, rileggere, rinominare', async () => {
  const chiave = await creaCategoria(PAPPA)
  expect(chiave).toMatch(/^mia[a-z]{12}$/)
  expect(await leggiCategorie()).toEqual([{ chiave, ...PAPPA }])
  await rinominaCategoria(chiave, 'Miele speciale')
  expect((await leggiCategorie())[0]?.nome).toBe('Miele speciale')
})
test('creata due volte, per una risposta persa o da due telefoni: ne resta una e torna la sua chiave', async () => {
  const chiave = await creaCategoria(PAPPA)
  expect(await creaCategoria({ ...PAPPA, nome: 'pappa reale' })).toBe(chiave)
  expect(await leggiCategorie()).toHaveLength(1)
})
test('rinominare con un nome già usato, o una categoria che non c\'è più', async () => {
  const chiave = await creaCategoria(PAPPA)
  await creaCategoria({ ...PAPPA, nome: 'Tisane' })
  await expect(rinominaCategoria(chiave, 'tisane')).rejects.toThrow('Hai già una categoria con questo nome.')
  await eliminaCategoria(chiave)
  await expect(rinominaCategoria(chiave, 'Altra')).rejects.toThrow("Qualcuno l'ha già eliminata.")
})
test('eliminare: dice quanti prodotti passano ad "Altro"', async () => {
  const chiave = await creaCategoria(PAPPA)
  await metti(altro, [riga({ nome: 'Vasetto', categoria: chiave, scadenza: '2027-01-02' }), riga({ nome: 'Uova', categoria: 'uova', scadenza: '2027-01-02' })])
  expect(await eliminaCategoria(chiave)).toEqual({ prodotti: 1 })
  expect((await altro.from('articolo').select('categoria').eq('nome', 'Vasetto')).data).toEqual([{ categoria: 'altro' }])
})
test('la duecentunesima: messaggio chiaro', async () => {
  const lettere = (n: number) => String(n).padStart(12, '0').replace(/\d/g, (c) => 'abcdefghij'.charAt(Number(c)))
  expect((await altro.from('categoria').insert(Array.from({ length: 200 }, (_, i) => ({ ...PAPPA, chiave: `mia${lettere(i)}`, nome: `C${i}` })))).error).toBeNull()
  await expect(creaCategoria(PAPPA)).rejects.toThrow('Hai già 200 categorie tue. Eliminane una da Profilo.')
}, 60_000)
test('senza rete: errore di rete', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(creaCategoria(PAPPA)).rejects.toMatchObject({ tipo: 'rete' })
  vi.unstubAllGlobals()
})
