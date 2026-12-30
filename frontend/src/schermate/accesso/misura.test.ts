import { expect, test } from 'vitest'
import { misuraControllo } from './useControllo.ts'

test('il riquadro anti-bot largo ha bisogno di 300 px: sotto si usa quello piccolo', () => {
  expect([252, 299, 300, 384].map(misuraControllo)).toEqual(['compact', 'compact', 'flexible', 'flexible'])
})
