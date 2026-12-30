import { createRequire } from 'node:module'
import { expect, test } from 'vitest'
import type { Articolo } from './articolo.ts'
import { type Base, CATALOGO, creaCatalogo } from './categorie.ts'
import { aggiungiGiorni } from './date.ts'
import { classificaRicette, daComprare, RICETTE, serveA } from './ricette.ts'

interface Vecchia { n: string; t: number; k: string[]; i: string[]; s: string[] }
interface Vecchio { id: string; food: string; exp: string }
const richiedi = createRequire(import.meta.url)
const Core = richiedi('../../../app/js/core.js') as { rankRecipes: (r: Vecchia[], v: Vecchio[], oggi: string) => { r: Vecchia; have: Vecchio[]; miss: string[] }[] }
const { RECIPES } = richiedi('../../../app/js/data.js') as { RECIPES: Vecchia[] }

const OGGI = '2026-12-30'
const art = (id: string, categoria: string, giorni: number, nome = id): Articolo => ({
  id, codice: null, nome, marca: '', descrizione: '', categoria, icona: null, formato: '', quantita: 1, posto: 'frigo',
  scadenza: aggiungiGiorni(OGGI, giorni), stimata: false, versione: 1, creato_da: null, creato_il: '', modificato_da: null,
})
const nomi = (a: Articolo[], c = CATALOGO) => classificaRicette(RICETTE, a, OGGI, c).map((x) => x.ricetta.nome)

test('i testi sono quelli della 3.1, e ogni ricetta ha un indirizzo suo', () => {
  expect(RICETTE.map((r) => ({ n: r.nome, t: r.minuti, k: r.basi, i: r.ingredienti, s: r.passi }))).toEqual(RECIPES)
  expect(new Set(RICETTE.map((r) => r.id)).size).toBe(RICETTE.length)
  for (const r of RICETTE) expect(r.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
})
test('stesso ordine della 3.1 su 20 frighi', () => {
  // Sempre gli stessi "a caso".
  let seme = 7
  const caso = (n: number) => { seme = (seme * 1103515245 + 12345) % 2147483648; return seme % n }
  const adatte = CATALOGO.tutte.filter((v) => RICETTE.some((r) => r.basi.includes(v.base)))
  for (let f = 0; f < 20; f++) {
    const frigo = Array.from({ length: 1 + caso(25) }, (_, i) => art(`p${i}`, adatte[caso(adatte.length)]?.chiave ?? 'altro', caso(24) - 4))
    const prima = Core.rankRecipes(RECIPES, frigo.map((a) => ({ id: a.id, food: CATALOGO.di(a.categoria).base, exp: a.scadenza })), OGGI)
    expect(classificaRicette(RICETTE, frigo, OGGI, CATALOGO).map((x) => [x.ricetta.nome, x.usa.map((a) => a.id), x.mancano])).toEqual(prima.map((x) => [x.r.n, x.have.map((h) => h.id), x.miss]))
  }
})
test('uova, spaghetti e prosciutto cotto: la carbonara è la prima', () => {
  const cotto = CATALOGO.indovina('Prosciutto cotto'), spaghetti = CATALOGO.indovina('Spaghetti')
  expect([cotto, spaghetti]).not.toContain('altro')
  const r = classificaRicette(RICETTE, [art('u', 'uova', 5), art('s', spaghetti, 300), art('p', cotto, 2)], OGGI, CATALOGO)[0]
  expect(r?.ricetta.nome).toBe('Carbonara')
  expect(r?.usa.map((a) => a.id)).toEqual(['u', 'p', 's'])
  expect(r?.mancano).toEqual([])
})
test('uno scaduto non conta; se ce n\'è un altro buono si usa quello', () => {
  expect(nomi([art('pollo', 'pollo', -1)])).toEqual([])
  expect(classificaRicette(RICETTE, [art('vecchio', 'pollo', -1), art('buono', 'pollo', 3)], OGGI, CATALOGO)[0]?.usa.map((a) => a.id)).toEqual(['buono'])
})
test('una categoria creata da chi usa l\'app vale come quella da cui prende il disegno', () => {
  const mie = creaCatalogo([{ chiave: 'miaabcdefghijkl', nome: 'Uova del vicino', icona: 'uova', posto: 'frigo', giorni: 20 }])
  expect(nomi([art('u', 'miaabcdefghijkl', 1)], mie)).toContain('Crêpes')
})
test('gli ingredienti hanno un nome da lista della spesa, e una categoria che esiste', () => {
  const nome = (b: Base) => daComprare(b, CATALOGO).nome
  expect([nome('verdura'), nome('uova'), nome('dolci'), nome('pastafresca')]).toEqual(['Verdura', 'Uova', 'Cioccolato', 'Gnocchi'])
  for (const r of RICETTE) for (const b of r.basi) {
    const { nome: n, categoria } = daComprare(b, CATALOGO)
    expect(n).not.toMatch(/^Altr/)
    expect(CATALOGO.di(categoria)).toMatchObject({ chiave: categoria, base: b })
    expect(serveA(categoria, b, CATALOGO)).toBe(true)
  }
})
test('una voce simile vale per ciò che manca, una qualsiasi no', () => {
  expect(serveA('cipollarossa', 'cipolle', CATALOGO)).toBe(true)
  expect(serveA('latte', 'cipolle', CATALOGO)).toBe(false)
  expect(serveA('dolci', 'dolci', CATALOGO)).toBe(false)
})
