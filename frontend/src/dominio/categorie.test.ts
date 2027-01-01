import { createRequire } from 'node:module'
import { expect, test } from 'vitest'
import { type Base, BASI, CATALOGO, categoriaValida, consiglioPer, creaCatalogo, formaValida } from './categorie.ts'
import { NOMI_DI_PROVA } from './nomi-di-prova.ts'

interface Cibo { n: string; d: number; fz?: number; p?: string; s?: number; nf?: number; tip: string }
const richiedi = createRequire(import.meta.url)
const Core = richiedi('../../../app/js/core.js') as {
  guessFood: (nome: string, tag: string[], cibi: Record<string, Cibo>) => string
  guessPlace: (nome: string, tag: string[], cibo: string, cibi: Record<string, Cibo>) => string
  suggestExpiry: (cibo: string, posto: string, oggi: string, cibi: Record<string, Cibo>) => string
}
const { FOODS } = richiedi('../../../app/js/data.js') as { FOODS: Record<string, Cibo> }
const T = '2026-12-30'
const chiavi = CATALOGO.tutte.map((v) => v.chiave)
const vecchie = Object.keys(FOODS) as Base[]
const PAPPA = { chiave: 'miaabcdefghijkl', nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 300 } as const

test('almeno 392 categorie, chiavi tutte diverse e accettate dal database', () => {
  expect(CATALOGO.tutte.length).toBeGreaterThanOrEqual(392)
  expect(new Set(chiavi).size).toBe(chiavi.length)
  expect(new Set(CATALOGO.tutte.map((v) => v.nome)).size).toBe(chiavi.length)
  expect(chiavi.every((k) => /^[a-z]{1,30}$/.test(k) && !k.startsWith('mia'))).toBe(true)
})
test('le 56 della 3.1 ci sono tutte, e ognuna è base di sé stessa', () => {
  expect(Object.keys(BASI)).toEqual(vecchie)
  expect(vecchie.every(categoriaValida)).toBe(true)
  expect(vecchie.map((k) => CATALOGO.di(k).base)).toEqual(vecchie)
  expect(vecchie.map((k) => BASI[k].consiglio)).toEqual(Object.values(FOODS).map((f) => f.tip))
})
test('ogni categoria ha una base della 3.1; in casa e igiene mai un alimento', () => {
  for (const v of CATALOGO.tutte) expect(Object.hasOwn(BASI, v.base), v.chiave).toBe(true)
  const casa = CATALOGO.tutte.filter((v) => v.reparto === 'Casa e pulizia' || v.reparto === 'Igiene e salute')
  expect(casa.length).toBeGreaterThan(40)
  expect(casa.filter((v) => !('nonAlimentare' in BASI[v.base])).map((v) => v.chiave)).toEqual([])
})
test.each([
  ['tagliatelle', 'pastafresca'], ['colomba', 'dolci'], ['tonnofresco', 'pesce'], ['alici', 'pesce'], ['brisee', 'sfoglia'], ['concentrato', 'passata'],
  ['medicine', 'integratori'], ['termometro', 'integratori'], ['barbabietole', 'verdura'], ['fagiolini', 'verdura'], ['tefreddo', 'bevande'], ['budino', 'dolci'],
])('base di %s: %s', (chiave, base) => { expect(CATALOGO.di(chiave).base).toBe(base) })

test('il nome fa trovare la categoria precisa', () => {
  expect(CATALOGO.indovina('Prosciutto cotto')).toBe('prosciuttocotto')
  expect(CATALOGO.di('prosciuttocotto').base).toBe('salumi')
  expect(CATALOGO.indovina('Spinaci surgelati')).toBe('spinaci')
  expect(CATALOGO.postoPer('Spinaci surgelati', [], 'spinaci')).toBe('freezer')
  expect(CATALOGO.di(CATALOGO.indovina('Bocconcini di manzo per gatti')).base).toBe(Core.guessFood('Bocconcini di manzo per gatti', [], FOODS))
  expect(CATALOGO.simili('Crema alle nocciole').map((v) => v.chiave)).toContain('crema')
  expect(CATALOGO.indovina('Xyz')).toBe('altro')
})

/** Qui la risposta nuova è più giusta di quella della 3.1. */
const CORRETTI = ['Fiocchi di latte', 'Pasta brisée', 'Pasta per pizza', 'Orzo solubile', 'Latte di mandorla']
test('per almeno 200 nomi la base è la categoria che dava la 3.1, e il posto è lo stesso', () => {
  expect(new Set(NOMI_DI_PROVA).size).toBeGreaterThanOrEqual(200)
  const diversi = NOMI_DI_PROVA.flatMap((nome) => {
    const prima = Core.guessFood(nome, [], FOODS), ora = CATALOGO.di(CATALOGO.indovina(nome)).base
    expect(CATALOGO.postoPer(nome, [], prima), nome).toBe(Core.guessPlace(nome, [], prima, FOODS))
    return prima === 'altro' || ora === prima ? [] : [nome]
  })
  expect(diversi.filter((n) => !CORRETTI.includes(n)).map((n) => `${n}: ${Core.guessFood(n, [], FOODS)}, ora ${CATALOGO.indovina(n)}`)).toEqual([])
})
test('stesse risposte della 3.1 dai tag degli archivi', () => {
  const tag = ['milks', 'creams', 'yogurts', 'cheeses', 'butters', 'eggs', 'poultries', 'meats', 'hams', 'seafood', 'salads', 'fruits', 'breads', 'dry-pastas', 'rices', 'legumes', 'sauces', 'beverages', 'snacks', 'coffees', 'spices', 'breakfast-cereals', 'frozen-foods', 'ice-creams', 'pet-foods', 'baby-foods', 'inventato']
  for (const t of tag) {
    const l = ['en:foods', `en:${t}`]
    expect(CATALOGO.indovina('Xyz', l), t).toBe(Core.guessFood('Xyz', l, FOODS))
  }
  expect(CATALOGO.postoPer('Merluzzo', ['en:frozen-foods'], 'pesce')).toBe('freezer')
})
test('durata tipica: quella della 3.1 per le 56, sempre futura per tutte', () => {
  for (const k of vecchie) for (const p of ['frigo', 'freezer', 'dispensa'] as const) expect(CATALOGO.scadenzaTipica(k, p, T), `${k} ${p}`).toBe(Core.suggestExpiry(k, p, T, FOODS))
  for (const k of chiavi) for (const p of ['frigo', 'freezer', 'dispensa'] as const) expect(CATALOGO.scadenzaTipica(k, p, T) > T, `${k} ${p}`).toBe(true)
})

test('una chiave sconosciuta si mostra come "Altro"', () => {
  expect(CATALOGO.di('miaabcdefghijkl').nome).toBe('Altro')
  expect(CATALOGO.di('constructor').nome).toBe('Altro')
  expect(['latte', 'miaabcdefghijkl', 'miacorta', 'inventata', 'toString', 'constructor', '__proto__', ''].map(categoriaValida)).toEqual([true, true, false, false, false, false, false, false])
  expect(['inventata', 'toString', 'a'.repeat(31), ''].map(formaValida)).toEqual([true, false, false, false])
})
test('ricerca: senza accenti, prima chi comincia così, vuota mostra tutto', () => {
  expect(CATALOGO.cerca('caffe')[0]?.nome).toMatch(/^Caffè/)
  expect(CATALOGO.cerca('  ')).toHaveLength(chiavi.length)
  expect(CATALOGO.cerca('qwerty')).toEqual([])
  expect(CATALOGO.cerca('shampoo')[0]?.chiave).toBe('shampoo')
})
test('le categorie proprie vengono prima, si riconoscono dal nome e prendono disegno e base da quella scelta', () => {
  const c = creaCatalogo([PAPPA])
  expect(c.indovina('Pappa reale bio')).toBe('miaabcdefghijkl')
  expect(c.reparti[0]).toBe('Le tue')
  expect(c.tutte).toHaveLength(chiavi.length + 1)
  expect(c.di('miaabcdefghijkl')).toMatchObject({ nome: 'Pappa reale', reparto: 'Le tue', icona: 'miele', base: 'dolci', mia: true })
  expect(c.postoPer('Pappa reale', [], 'miaabcdefghijkl')).toBe('dispensa')
  expect(c.scadenzaTipica('miaabcdefghijkl', 'dispensa', '2026-01-01')).toBe('2026-10-28')
  expect(CATALOGO.reparti).not.toContain('Le tue')
})
test('riconoscere 300 nomi non si sente', () => {
  const t = performance.now()
  for (let i = 0; i < 300; i++) CATALOGO.indovina(`Prosciutto cotto alta qualità ${i}`)
  expect(performance.now() - t).toBeLessThan(500)
})
test('una categoria propria dal nome corto non si prende i nomi che cominciano allo stesso modo', () => {
  const c = creaCatalogo([{ ...PAPPA, nome: 'Pan' }])
  expect(c.indovina('Panna fresca')).toBe('panna')
  expect(c.indovina('Pan di zucchero')).toBe(PAPPA.chiave)
})
test('nome già usato: senza badare a maiuscole, accenti e spazi', () => {
  const c = creaCatalogo([PAPPA])
  expect(c.conNome('  pappa  REALE ')?.chiave).toBe(PAPPA.chiave)
  expect(c.conNome('caffè')?.nome).toBe(c.conNome('CAFFE')?.nome)
  expect(c.conNome('Pappa')).toBeUndefined()
})
test('consiglio: da scaduto dipende dal cibo', () => {
  expect(consiglioPer('latte', false)).toBe('Usalo per besciamella, purè, crêpes o budino.')
  expect(consiglioPer('latte', true)).toBe('Da scaduto non si mangia: buttalo.')
  expect(consiglioPer('pasta', true)).toBe('Controlla odore e aspetto prima di decidere.')
  expect(consiglioPer('integratori', true)).toBe('I farmaci scaduti vanno nel contenitore della farmacia.')
})
test('"decongelato" vuol dire il contrario di surgelato: sta in frigo', () => {
  for (const nome of ['Filetto di merluzzo decongelato', 'Gamberi decongelati', 'Salmone scongelato']) expect(CATALOGO.postoPer(nome, [], 'pesce'), nome).toBe('frigo')
  expect(CATALOGO.postoPer('Gamberi congelati', [], 'pesce')).toBe('freezer')
})
