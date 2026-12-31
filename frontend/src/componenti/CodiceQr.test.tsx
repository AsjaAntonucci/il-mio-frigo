import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { encode } from 'uqr'
import { expect, test, vi } from 'vitest'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import { CodiceQr } from './CodiceQr.tsx'

const TESTO = `https://esempio.test/il-mio-frigo/#/invito/${'0a9f'.repeat(16)}`

/** Rilegge il disegno: quali quadretti il percorso riempie di scuro. */
function rilegge(svg: Element) {
  const lato = Number(svg.getAttribute('viewBox')?.split(' ')[2])
  const scuri = Array.from({ length: lato }, () => Array.from({ length: lato }, () => false))
  const d = svg.querySelector('path')?.getAttribute('d') ?? ''
  for (const [, x, y] of d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) (scuri[Number(y)] as boolean[])[Number(x)] = true
  return scuri
}

test('il disegno è la matrice di uqr, con il bordo vuoto di 4, scuro su bianco, e si rilegge', async () => {
  render(<CodiceQr testo={TESTO} nome="Codice di prova" />)
  const svg = await screen.findByRole('img', { name: 'Codice di prova' })
  const scuri = rilegge(svg), lato = scuri.length
  expect(scuri).toEqual(encode(TESTO, { ecc: 'M', border: 4 }).data)
  const bordo = scuri.flatMap((riga, y) => riga.filter((_, x) => Math.min(x, y, lato - 1 - x, lato - 1 - y) < 4))
  expect(bordo).not.toContain(true)
  expect(scuri[4]?.[4]).toBe(true)
  expect(svg.getAttribute('shape-rendering')).toBe('crispEdges')
  expect(svg.querySelector('rect')?.getAttribute('fill')).toBe('#fff')
  expect(svg.querySelector('path')?.getAttribute('fill')).toBe('#000')
  expect(svg.querySelectorAll('path')).toHaveLength(1)

  const file = readFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')
  await prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(file).buffer }, fireImmediately: true })
  const scala = 4, punti = lato * scala, data = new Uint8ClampedArray(punti * punti * 4).fill(255)
  for (let y = 0; y < punti; y++) for (let x = 0; x < punti; x++) if (scuri[Math.floor(y / scala)]?.[Math.floor(x / scala)]) data.fill(0, (y * punti + x) * 4, (y * punti + x) * 4 + 3)
  const [letto] = await readBarcodes({ data, width: punti, height: punti, colorSpace: 'srgb' }, { formats: ['QRCode'] })
  expect(letto?.text).toBe(TESTO)
})

test('finché si carica tiene già il posto', async () => {
  const { container } = render(<CodiceQr testo={TESTO} nome="Codice di prova" />)
  expect(screen.queryByRole('img')).toBeNull()
  expect(container.firstElementChild?.classList.contains('aspect-square')).toBe(true)
  await screen.findByRole('img')
})

test('se la libreria non si carica lo dice, senza rompere niente', async () => {
  vi.resetModules()
  vi.doMock('uqr', () => { throw new Error('rete') })
  render(<CodiceQr testo={TESTO} nome="Codice di prova" />)
  expect((await screen.findByRole('alert')).textContent).toBe('Non riesco a disegnare il codice. Manda il link.')
  expect(screen.queryByRole('img')).toBeNull()
  vi.doUnmock('uqr')
})
