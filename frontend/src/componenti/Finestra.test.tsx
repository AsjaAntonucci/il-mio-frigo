import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Bottone } from './Bottone.tsx'
import { Campo } from './Campo.tsx'
import { Finestra, useFinestra } from './Finestra.tsx'

function Modulo() {
  const { vai, chiudi } = useFinestra()
  return <><Campo etichetta="Nome" /><Bottone tipo="modifica" onClick={() => { vai('Categoria', <Categorie />) }}>Categoria</Bottone><Bottone tipo="neutro" onClick={() => { void chiudi() }}>Chiudi</Bottone></>
}
function Categorie() {
  const { torna } = useFinestra()
  return <><h2>Scegli</h2><Bottone tipo="conferma" onClick={torna}>Latte</Bottone></>
}

test('una schermata sopra l\'altra: Esc torna indietro di una e ciò che è scritto resta', async () => {
  const user = userEvent.setup(), onChiudi = vi.fn()
  render(<StrictMode><Finestra titolo="Nuovo prodotto" onChiudi={onChiudi}><Modulo /></Finestra></StrictMode>)
  expect(screen.getByRole('dialog', { name: 'Nuovo prodotto' })).toBeTruthy()
  await user.type(screen.getByLabelText('Nome'), 'Latte')
  await user.click(screen.getByRole('button', { name: 'Categoria' }))
  expect(screen.getByRole('dialog', { name: 'Categoria' })).toBeTruthy()
  expect(screen.queryByRole('textbox', { name: 'Nome' })).toBeNull()
  await user.keyboard('{Escape}')
  expect(screen.getByLabelText<HTMLInputElement>('Nome').value).toBe('Latte')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Categoria' }))
  expect(onChiudi).not.toHaveBeenCalled()
  await user.keyboard('{Escape}')
  await waitFor(() => { expect(onChiudi).toHaveBeenCalledOnce() })
})
test('chiusa due volte di fila avvisa una volta sola', async () => {
  const onChiudi = vi.fn()
  render(<Finestra titolo="Prova" onChiudi={onChiudi}><Modulo /></Finestra>)
  await userEvent.dblClick(screen.getByRole('button', { name: 'Chiudi' }))
  await waitFor(() => { expect(onChiudi).toHaveBeenCalledOnce() })
})
test('chiusa dal browser, per esempio con Indietro su Android: con una schermata sopra torna a quella sotto', async () => {
  const onChiudi = vi.fn()
  render(<Finestra titolo="Prova" onChiudi={onChiudi}><Modulo /></Finestra>)
  await userEvent.click(screen.getByRole('button', { name: 'Categoria' }))
  const d = screen.getByRole<HTMLDialogElement>('dialog')
  const forza = () => { act(() => { d.close(); d.dispatchEvent(new Event('close')) }) }
  forza()
  expect(d.open).toBe(true)
  expect(screen.getByLabelText('Nome')).toBeTruthy()
  expect(onChiudi).not.toHaveBeenCalled()
  forza()
  expect(onChiudi).toHaveBeenCalledOnce()
})
test('il fuoco entra nella finestra e poi torna dov\'era; il resto della pagina non sente i tasti', async () => {
  function Pagina() {
    const [aperta, apri] = useState(false)
    return <><Bottone tipo="conferma" onClick={() => { apri(true) }}>Apri</Bottone>{aperta && <Finestra titolo="Prova" onChiudi={() => { apri(false) }}><h2 data-fuoco="" tabIndex={-1}>Latte</h2><Modulo /></Finestra>}</>
  }
  render(<Pagina />)
  const apri = screen.getByRole('button', { name: 'Apri' })
  await userEvent.click(apri)
  expect(document.activeElement?.textContent).toBe('Latte')
  await userEvent.keyboard('{Escape}')
  await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
  expect(document.activeElement).toBe(apri)
})
