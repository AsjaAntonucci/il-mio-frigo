import { beforeEach, expect, test } from 'vitest'
import { dimenticaInvito, dopoAccesso, ricordaInvito } from './invito.ts'

const CODICE = 'a1'.repeat(32), ORA = Date.UTC(2027, 0, 5, 12)
beforeEach(() => { localStorage.clear() })

test("dopo l'accesso si torna all'invito aperto prima; senza invito, dove si voleva andare", () => {
  expect(dopoAccesso(undefined, ORA)).toBe('/')
  expect(dopoAccesso('/spesa', ORA)).toBe('/spesa')
  ricordaInvito(CODICE, ORA)
  expect(dopoAccesso('/spesa', ORA)).toBe(`/invito/${CODICE}`)
  dimenticaInvito()
  expect(dopoAccesso(undefined, ORA)).toBe('/')
})
test('un invito vale 24 ore: dopo non riporta più lì e non resta sul dispositivo', () => {
  ricordaInvito(CODICE, ORA)
  expect(dopoAccesso(undefined, ORA + 86_400_000 - 1)).toBe(`/invito/${CODICE}`)
  expect(dopoAccesso(undefined, ORA + 86_400_000)).toBe('/')
  expect(localStorage).toHaveLength(0)
})
test.each(['', 'x', CODICE.slice(1), CODICE.toUpperCase(), '../../profilo'])('un codice che non può valere (%s) non si ricorda', (codice) => {
  ricordaInvito(codice, ORA)
  expect(dopoAccesso(undefined, ORA)).toBe('/')
})
test.each(['', 'null', '{', '{"codice":"/profilo","quando":1}', '{"codice":7}'])('memoria rovinata (%s): si va al frigo', (scritto) => {
  localStorage.setItem('frigo4.invito', scritto)
  expect(dopoAccesso(undefined, ORA)).toBe('/')
})
