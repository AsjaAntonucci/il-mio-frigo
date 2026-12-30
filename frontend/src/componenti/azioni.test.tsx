import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { BarraAzioni } from './BarraAzioni.tsx'
import { Bottone, type TipoBottone } from './Bottone.tsx'

const testi = () => screen.getAllByRole('button').map((b) => b.textContent)
const tutti: TipoBottone[] = ['conferma', 'elimina', 'modifica', 'neutro', 'annulla']
const giusto = ['annulla', 'neutro', 'elimina', 'modifica', 'conferma']

test.each([[tutti], [tutti.toReversed()], [['modifica', 'annulla', 'conferma', 'elimina', 'neutro'] as TipoBottone[]]])(
  'ordine fisso anche nella lettura da tastiera, da %j',
  (arrivo) => {
    render(<BarraAzioni>{arrivo.map((t) => <Bottone key={t} tipo={t}>{t}</Bottone>)}</BarraAzioni>)
    expect(testi()).toEqual(giusto)
  },
)
test('a sinistra ciò che esce o toglie, a destra ciò che cambia o conferma', () => {
  render(<BarraAzioni>{tutti.map((t) => <Bottone key={t} tipo={t}>{t}</Bottone>)}</BarraAzioni>)
  const lato = (nome: string) => screen.getByRole('button', { name: nome }).closest('[data-lato]')?.getAttribute('data-lato')
  expect(giusto.map(lato)).toEqual(['sinistra', 'sinistra', 'sinistra', 'destra', 'destra'])
})
test('accetta pulsanti condizionali e raggruppati', () => {
  render(
    <BarraAzioni>
      {false}
      <>
        <Bottone tipo="conferma">Salva</Bottone>
        <Bottone tipo="annulla">Annulla</Bottone>
      </>
      {null}
    </BarraAzioni>,
  )
  expect(testi()).toEqual(['Annulla', 'Salva'])
})
test('rifiuta ciò che non è un Bottone, perché non saprebbe dove metterlo', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() => render(<BarraAzioni><button>Libero</button></BarraAzioni>)).toThrow('BarraAzioni accetta solo <Bottone>')
})
test('senza pulsanti non lascia una barra vuota', () => {
  const { container } = render(<BarraAzioni>{null}</BarraAzioni>)
  expect(container.innerHTML).toBe('')
})
test('solo una barra con "Annulla" è un modulo: su telefono il menu si nasconde', () => {
  const { container, rerender } = render(<BarraAzioni><Bottone tipo="conferma">Salva</Bottone></BarraAzioni>)
  expect(container.querySelector('[data-modulo]')).toBeNull()
  rerender(<BarraAzioni><Bottone tipo="annulla">Annulla</Bottone><Bottone tipo="conferma">Salva</Bottone></BarraAzioni>)
  expect(container.querySelector('[data-modulo]')).not.toBeNull()
})
test('un pulsante non invia il modulo per sbaglio: per inviare va chiesto', async () => {
  const invia = vi.fn((e: { preventDefault(): void }) => { e.preventDefault() })
  render(<form onSubmit={invia}><Bottone tipo="modifica">Cambia</Bottone><Bottone tipo="conferma" type="submit">Salva</Bottone></form>)
  await userEvent.click(screen.getByRole('button', { name: 'Cambia' }))
  expect(invia).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
  expect(invia).toHaveBeenCalledOnce()
})
test('un collegamento può avere lo stesso aspetto e resta un collegamento', () => {
  render(<BarraAzioni><Bottone tipo="annulla" asChild><a href="#/">Annulla</a></Bottone></BarraAzioni>)
  const a = screen.getByRole('link', { name: 'Annulla' })
  expect(a.dataset['tipo']).toBe('annulla')
  expect(a.hasAttribute('type')).toBe(false)
})
