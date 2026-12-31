import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'

const testo = readFileSync('public/avvio.js', 'utf8')
const INVITO = `#unisci=${'a'.repeat(24)}.${'b'.repeat(43)}`

/** Esegue avvio.js in una finestra finta. */
function avvia(hash: string, recente = true) {
  const eventi: Record<string, () => void> = {}
  const location = { hash, replace: vi.fn() }
  const document = { body: { innerHTML: 'app' } }
  const finestra = { ...(recente ? { CSSPropertyRule: 1 } : {}), CSS: { supports: () => recente }, addEventListener: (n: string, f: () => void) => { eventi[n] = f } }
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
  new Function('window', 'document', 'location', testo)(finestra, document, location)
  return { location, document, eventi }
}

test('il collegamento creato dal tablet passa alla 3.1 con il suo codice', () => {
  expect(avvia(INVITO).location.replace).toHaveBeenCalledExactlyOnceWith(`v3/${INVITO}`)
})
test('anche se la 4.0 è già aperta', () => {
  const { location, eventi } = avvia('#/spesa')
  expect(location.replace).not.toHaveBeenCalled()
  location.hash = INVITO
  eventi.hashchange?.()
  expect(location.replace).toHaveBeenCalledExactlyOnceWith(`v3/${INVITO}`)
})
test("gli indirizzi della 4.0 restano nell'app", () => {
  for (const h of ['', '#/', '#/invito/abc', '#/conferma?x=#unisci=1']) expect(avvia(h).location.replace).not.toHaveBeenCalled()
})
test('un browser troppo vecchio riceve una spiegazione e la 3.1', () => {
  const { document, eventi } = avvia('', false)
  eventi.DOMContentLoaded?.()
  expect(document.body.innerHTML).toContain('href="v3/"')
  expect(document.body.innerHTML).toContain('Aggiorna il browser')
})
test('un browser recente apre l\'app', () => {
  const { document, eventi } = avvia('')
  eventi.DOMContentLoaded?.()
  expect(document.body.innerHTML).toBe('app')
})
test('si legge anche nei browser vecchi: niente sintassi recente', () => {
  expect(testo).not.toMatch(/=>|`|\b(?:const|let|async|await)\b|\?\.|\?\?/)
})
