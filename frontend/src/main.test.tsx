import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  document.body.innerHTML = '<div id="root"></div>'
})

test("l'app si monta e mostra il contenuto principale", async () => {
  await act(() => import('./main.tsx'))
  expect(document.querySelectorAll('main')).toHaveLength(1)
  // La sessione si legge dopo il montaggio, e qui si carica tutta l'app: con il computer occupato serve tempo.
  await vi.waitFor(() => { expect(document.querySelector('h1')?.textContent).toBe('Apri il tuo frigo') })
}, 20_000)
