import { expect, test } from 'vitest'
import { schemaAccesso, schemaIscrizione, schemaNuovaPassword, schemaRecupero } from './account.ts'

const errori = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => r.error?.issues.map((i) => `${i.path.join()}: ${i.message}`) ?? []
const nuovo = (dati: object) => schemaIscrizione.safeParse({ nome: 'Anna', email: 'anna@example.com', password: 'dieci-e-più', ...dati })

test('password: almeno 10 caratteri, al massimo i 72 byte che il server può leggere', () => {
  expect(errori(nuovo({ password: '123456789' }))).toEqual(['password: Usa almeno 10 caratteri'])
  expect(nuovo({ password: '1234567890' }).success).toBe(true)
  expect(nuovo({ password: 'x'.repeat(72) }).success).toBe(true)
  expect(errori(nuovo({ password: 'x'.repeat(73) }))).toEqual(['password: Password troppo lunga: al massimo 72 caratteri'])
  expect(nuovo({ password: 'è'.repeat(37) }).success).toBe(false)
  expect(errori(schemaNuovaPassword.safeParse({ password: 'corta' }))).toEqual(['password: Usa almeno 10 caratteri'])
})
test('la password non viene ritoccata, nemmeno gli spazi', () => {
  expect(nuovo({ password: '  spazi veri  ' }).data?.password).toBe('  spazi veri  ')
})
test("email ripulita dagli spazi del telefono; se non è un'email lo dice", () => {
  expect(schemaRecupero.parse({ email: ' anna@example.com ' })).toEqual({ email: 'anna@example.com' })
  for (const email of ['', 'anna', 'anna@', 'a b@example.com']) expect(errori(schemaRecupero.safeParse({ email }))).toEqual(["email: Scrivi un'email valida, per esempio nome@esempio.it"])
})
test('nome: obbligatorio, 40 caratteri come nel database, senza a capo', () => {
  expect(errori(nuovo({ nome: '  ' }))).toEqual(['nome: Scrivi il tuo nome'])
  expect(nuovo({ nome: ' Anna\nMaria ' }).data?.nome).toBe('Anna Maria')
  expect(nuovo({ nome: '🍋'.repeat(40) }).success).toBe(true)
  expect(errori(nuovo({ nome: 'x'.repeat(41) }))).toEqual(['nome: Nome: al massimo 40 caratteri'])
})
test("all'accesso non si spiegano le regole: basta aver scritto qualcosa", () => {
  expect(schemaAccesso.safeParse({ email: 'anna@example.com', password: 'x' }).success).toBe(true)
  expect(errori(schemaAccesso.safeParse({ email: 'anna@example.com', password: '' }))).toEqual(['password: Scrivi la password'])
})
