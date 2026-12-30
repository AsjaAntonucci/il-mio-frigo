import { expect, type Page, test } from '@playwright/test'
import { creaAccount, dispositivo, metti, riga } from '../prove/locale.ts'
import { controllaAperta, controllaVista } from './controlli.ts'

const PAPPA = { chiave: 'miaabcdefghijkl', nome: 'Pappa reale', icona: 'miele', posto: 'dispensa', giorni: 300 }
async function dentro(page: Page, conPappa = true) {
  const { db, sessione } = await dispositivo(await creaAccount())
  if (conPappa) {
    expect((await db.from('categoria').insert(PAPPA)).error).toBeNull()
    await metti(db, ['Uno', 'Due', 'Tre'].map((nome) => riga({ nome, categoria: PAPPA.chiave, scadenza: '2027-03-01' })))
  }
  await page.addInitScript((s) => { localStorage.setItem('frigo4.sessione', s) }, JSON.stringify(sessione))
  return db
}
const finestra = (page: Page) => page.getByRole('dialog')

test('in Profilo: rinomina ed elimina, dicendo quanti prodotti cambiano', async ({ page }) => {
  const db = await dentro(page)
  await page.goto('#/profilo')
  await page.getByRole('link', { name: 'Le tue categorie' }).click()
  await page.getByRole('button', { name: /Pappa reale/ }).click()
  await finestra(page).getByLabel('Nome').fill('burro')
  await finestra(page).getByRole('button', { name: 'Salva' }).click()
  await expect(finestra(page)).toContainText('Esiste già: Burro.')
  await finestra(page).getByLabel('Nome').fill('Miele di montagna')
  await finestra(page).getByRole('button', { name: 'Salva' }).click()
  await expect(finestra(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Miele di montagna/ }).click()
  await finestra(page).getByRole('button', { name: 'Elimina' }).click()
  await expect(finestra(page)).toContainText('I 3 prodotti che la usano passano ad Altro. Non si può annullare.')
  await controllaAperta(page)
  await finestra(page).getByRole('button', { name: 'Elimina' }).click()
  await expect(finestra(page)).toHaveCount(0)
  await expect(page.getByRole('main')).toContainText('Non ne hai ancora create')
  expect((await db.from('articolo').select('categoria')).data).toEqual([{ categoria: 'altro' }, { categoria: 'altro' }, { categoria: 'altro' }])
})
test('eliminando, senza sapere quanti prodotti la usano non dice che non la usa nessuno', async ({ page }) => {
  await dentro(page)
  await page.route('**/rest/v1/articolo*', (r) => r.abort())
  await page.goto('#/profilo/categorie')
  await page.getByRole('button', { name: /Pappa reale/ }).click()
  await finestra(page).getByRole('button', { name: 'Elimina' }).click()
  await expect(finestra(page)).toContainText('I prodotti che la usano passano ad Altro. Non si può annullare.')
})
test('se ne crea una da Profilo, e compare subito', async ({ page }) => {
  const db = await dentro(page, false)
  await page.goto('#/profilo/categorie')
  await page.getByRole('button', { name: 'Nuova categoria' }).click()
  await finestra(page).getByLabel('Nome').fill('Miele di castagno')
  await finestra(page).getByRole('button', { name: 'Crea categoria' }).click()
  await expect(finestra(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Miele di castagno/ })).toBeVisible()
  expect((await db.from('categoria').select('nome, icona')).data).toEqual([{ nome: 'Miele di castagno', icona: 'miele' }])
})
for (const [larga, alta] of [[320, 640], [390, 844], [1280, 800]] as const) {
  test(`pagina delle categorie a ${larga} px`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: alta })
    await dentro(page)
    await controllaVista(page, 'profilo/categorie', `${larga}-profilo-categorie`)
  })
}
