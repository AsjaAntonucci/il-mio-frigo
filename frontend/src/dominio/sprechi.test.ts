import { expect, test } from 'vitest'
import { CATALOGO, creaCatalogo } from './categorie.ts'
import { nomeMese } from './date.ts'
import { inizioSprechi, type Movimento, riassumiSprechi } from './sprechi.ts'

const m = (esito: Movimento['esito'], quando: string, quantita = 1, categoria = 'latte'): Movimento => ({ esito, quando, quantita, categoria })
const OGGI = '2027-02-10'

test('sempre sei mesi, con gennaio dopo dicembre e zero dove non c\'è niente', () => {
  const { mesi } = riassumiSprechi([m('buttato', '2026-12-31', 2), m('buttato', '2027-01-01', 3), m('consumato', '2027-01-15', 4), m('buttato', '2027-01-20')], OGGI, CATALOGO)
  expect(mesi).toEqual([
    { mese: '2026-09', buttati: 0, consumati: 0 }, { mese: '2026-10', buttati: 0, consumati: 0 }, { mese: '2026-11', buttati: 0, consumati: 0 },
    { mese: '2026-12', buttati: 2, consumati: 0 }, { mese: '2027-01', buttati: 4, consumati: 4 }, { mese: '2027-02', buttati: 0, consumati: 0 },
  ])
  expect(inizioSprechi(OGGI)).toBe('2026-09-01')
  expect(inizioSprechi('2026-12-31')).toBe('2026-07-01')
})
test('ciò che è più vecchio, o segnato da un orologio avanti, non conta', () => {
  expect(riassumiSprechi([m('buttato', '2026-08-31'), m('buttato', '2027-03-01')], OGGI, CATALOGO)).toMatchObject({ piuButtate: [], mesi: expect.not.arrayContaining([expect.objectContaining({ buttati: 1 })]) as unknown })
})
test('al massimo tre categorie, dalla più buttata; il consumato non conta', () => {
  const r = riassumiSprechi([m('buttato', OGGI, 2, 'latte'), m('buttato', OGGI, 5, 'insalata'), m('buttato', OGGI, 1, 'latte'), m('buttato', OGGI, 2, 'pane'), m('buttato', OGGI, 1, 'mele'), m('consumato', OGGI, 9, 'uova')], OGGI, CATALOGO)
  expect(r.piuButtate).toEqual([{ nome: 'Insalata', categoria: 'insalata', quantita: 5 }, { nome: 'Latte', categoria: 'latte', quantita: 3 }, { nome: 'Pane', categoria: 'pane', quantita: 2 }])
})
test('una categoria propria ha il suo nome; se non c\'è più è "Altro"', () => {
  const mia = 'miaabcdefghijkl', righe = [m('buttato', OGGI, 1, mia)]
  expect(riassumiSprechi(righe, OGGI, creaCatalogo([{ chiave: mia, nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 9 }])).piuButtate[0]?.nome).toBe('Pappa reale')
  expect(riassumiSprechi([...righe, m('buttato', OGGI, 1, 'altro')], OGGI, CATALOGO).piuButtate).toEqual([{ nome: 'Altro', categoria: 'altro', quantita: 2 }])
})
test('i nomi dei mesi', () => { expect([nomeMese('2027-01'), nomeMese('2026-12')]).toEqual(['Gennaio', 'Dicembre']) })
