import { expect, test } from 'vitest'
import { componiScadenza, leggiScadenza, scriviScadenza } from './scadenza.ts'

test('giorno, mese e anno; oppure solo mese e anno, che vale fino a fine mese', () => {
  expect(leggiScadenza('311227')).toEqual({ data: '2027-12-31', soloMese: false })
  expect(leggiScadenza('31122027')).toEqual({ data: '2027-12-31', soloMese: false })
  expect(leggiScadenza('31/12/2027')).toEqual({ data: '2027-12-31', soloMese: false })
  expect(leggiScadenza('112028')).toEqual({ data: '2028-11-30', soloMese: true })
  expect(leggiScadenza('022028')).toEqual({ data: '2028-02-29', soloMese: true })
  expect(leggiScadenza('290228')).toEqual({ data: '2028-02-29', soloMese: false })
})
test('corretta a mano, con una cifra sola tra le barre', () => {
  expect(leggiScadenza('5/12/2027')).toEqual({ data: '2027-12-05', soloMese: false })
  expect(leggiScadenza('31/1/27')).toEqual({ data: '2027-01-31', soloMese: false })
  expect(leggiScadenza('31/0/27')).toEqual({ manca: true })
  expect(leggiScadenza('/12/2027')).toEqual({ data: '2027-12-31', soloMese: true }) // tolto il giorno resta il mese
})
test('mancano cifre', () => {
  expect(leggiScadenza('311220')).toEqual({ manca: true }) // può essere l'inizio di 31122028
  for (const t of ['', '3', '3112', '31122', '3112202']) expect(leggiScadenza(t)).toEqual({ manca: true })
})
test('non è una data', () => {
  for (const t of ['310227', '132028', '002028', '290227', '31122127', '000127']) expect(leggiScadenza(t)).toEqual({ errore: true })
})
test('le barre si mettono da sole', () => {
  expect(componiScadenza('1/2/27')).toBe('01/02/27')
  expect(componiScadenza('112028')).toBe('11/2028')
  expect(componiScadenza('11/2028')).toBe('11/2028')
  expect(componiScadenza('3112')).toBe('31/12')
  expect(componiScadenza('31.12.2027')).toBe('31/12/2027')
  expect(componiScadenza('311220279')).toBe('31/12/2027')
  expect(componiScadenza('scade 12')).toBe('12')
})
test('scritta come sulla confezione, e riletta uguale', () => {
  expect(scriviScadenza('2027-12-31')).toBe('31/12/2027')
  expect(leggiScadenza(scriviScadenza('2028-02-29'))).toEqual({ data: '2028-02-29', soloMese: false })
})
