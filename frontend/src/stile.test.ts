import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync('src/index.css', 'utf8')
const colori = new Map(Array.from(css.matchAll(/^\s*--([\w-]+):\s*(#[0-9a-f]{6});/gim), (m) => [m[1] ?? '', m[2] ?? '']))
const valore = (nome: string) => {
  const c = colori.get(nome)
  if (!c) throw new Error(`Manca il colore --${nome}`)
  return c
}
function luminosita(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrasto(a: string, b: string) {
  const [x = 0, y = 0] = [luminosita(valore(a)), luminosita(valore(b))].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const coppie = Array.from(colori.keys())
  .filter((n) => n.endsWith('-foreground'))
  .map((n) => [n, n.replace(/-foreground$/, '')] as const)
const altre = [
  ['foreground', 'background'],
  ['foreground', 'ripiano-scaduto'],
  ['foreground', 'ripiano-presto'],
  ['foreground', 'ripiano-bene'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['annulla', 'card'],
  ['scaduto', 'card'],
  ['scaduto', 'background'],
  ['porta-tenue', 'porta'],
  ['foreground', 'guarnizione'],
] as const

test('la prova trova davvero le coppie', () => {
  expect(coppie.length).toBeGreaterThanOrEqual(10)
})
test.each([...coppie, ...altre])('testo %s su %s: almeno 4,5:1', (testo, sfondo) => {
  expect(contrasto(testo, sfondo)).toBeGreaterThanOrEqual(4.5)
})
test.each([
  ['input', 'card'],
  ['input', 'background'],
  ['ring', 'background'],
  ['ring', 'card'],
  ['sidebar-ring', 'sidebar'],
  ['sidebar-ring', 'porta'],
] as const)('bordo %s su %s: almeno 3:1', (bordo, sfondo) => {
  expect(contrasto(bordo, sfondo)).toBeGreaterThanOrEqual(3)
})
test('i colori dei pulsanti sono quelli decisi nel progetto, sezione 7.2', () => {
  expect(['conferma', 'modifica', 'annulla', 'elimina'].map(valore)).toEqual(['#1F7A45', '#1D5F8C', '#A3211A', '#A3211A'])
})
test('i colori del restyling: porta verde fuori, ripiani chiari dentro', () => {
  expect(['background', 'foreground', 'porta', 'sidebar', 'input'].map(valore)).toEqual(['#DFEBE6', '#12291D', '#14452F', '#0D2F20', '#6A8778'])
  expect(readFileSync('index.html', 'utf8')).toContain('<meta name="theme-color" content="#14452F" />')
})
test('i caratteri arrivano dal sito, non da terzi', () => {
  const indirizzi = Array.from(css.matchAll(/url\(["']?([^"')]+)/g), (m) => m[1])
  expect(indirizzi).toHaveLength(2)
  expect(indirizzi.filter((u) => !/^\.\/caratteri\/\w+\.woff2$/.test(u ?? ''))).toEqual([])
  expect(readdirSync('src/caratteri').filter((f) => f.endsWith('.woff2'))).toHaveLength(2)
})
