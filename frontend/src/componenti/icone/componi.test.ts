import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'
import { BASI, CATALOGO } from '@/dominio/categorie.ts'
import { disegnoDi } from './componi.ts'

const disegni = CATALOGO.tutte.map((v) => [v.chiave, disegnoDi(v.chiave)] as const)

test('ogni categoria ha il suo disegno, tutti diversi', () => {
  for (const [chiave, d] of disegni) expect(d, chiave).toMatch(/^<(path|circle|rect|ellipse|g)[ >]/)
  expect(new Set(disegni.map(([, d]) => d)).size).toBe(CATALOGO.tutte.length)
})
test('solo forme: niente stili, script o collegamenti, e nessun valore mancante', () => {
  expect(disegni.filter(([, d]) => /style=|<script|\son\w+=|href=|undefined|NaN/.test(d)).map(([k]) => k)).toEqual([])
})
test('SVG scritto bene', () => {
  const lettore = new DOMParser()
  for (const [chiave, d] of disegni) expect(lettore.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${d}</svg>`, 'image/svg+xml').querySelector('parsererror'), chiave).toBeNull()
})
test('i 56 disegni della 3.1 non cambiano', () => {
  const finestra: { Icons?: (k: string) => string } = {}
  runInNewContext(readFileSync('../app/js/icons.js', 'utf8'), { window: finestra })
  for (const k of Object.keys(BASI)) expect(disegnoDi(k), k).toBe(finestra.Icons?.(k).replace(/^<svg[^>]*>|<\/svg>$/g, ''))
})
test('una chiave sconosciuta ha il disegno di "Altro"', () => {
  expect(disegnoDi('constructor')).toBe(disegnoDi('altro'))
})
