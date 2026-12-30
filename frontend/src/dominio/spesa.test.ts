import { expect, test } from 'vitest'
import { nomeVoce, voceCon } from './spesa.ts'

test('il nome ha la maiuscola e nessuno spazio di troppo', () => {
  expect(nomeVoce('  pane\n integrale ')).toBe('Pane integrale')
  expect(nomeVoce('èclair')).toBe('Èclair')
  expect(nomeVoce('   ')).toBe('')
  expect(() => nomeVoce('x'.repeat(81))).toThrow()
})
test('due nomi uguali a parte maiuscole, accenti e spazi sono la stessa voce', () => {
  const voci = [{ nome: 'Caffè' }, { nome: 'Pane integrale' }]
  expect(voceCon(voci, 'CAFFE')?.nome).toBe('Caffè')
  expect(voceCon(voci, 'pane  integrale')?.nome).toBe('Pane integrale')
  expect(voceCon(voci, 'pane')).toBeUndefined()
})
