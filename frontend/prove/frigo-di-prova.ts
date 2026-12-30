/** Riempie il frigo di un account di prova sul Supabase locale: npm run prova. Si può ripetere: ricomincia da capo. */
import { creaAccount, dispositivo, metti, type Persona, riga } from './locale.ts'

const PERSONA: Persona = { nome: 'Anna', email: 'anna@example.com', password: 'frigo-di-prova' }
const giorno = (tra: number) => { const d = new Date(); d.setDate(d.getDate() + tra); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const p = (nome: string, marca: string, categoria: string, tra: number, quantita = 1, posto = 'frigo', stimata = false) => riga({ nome, marca, categoria, scadenza: giorno(tra), quantita, posto, stimata })

await creaAccount(PERSONA).catch((e: unknown) => { if ((e as { code?: string }).code !== 'email_exists') throw e })
const { db } = await dispositivo(PERSONA)
const { error } = await db.from('articolo').delete().neq('nome', '')
if (error) throw error
await metti(db, [
  p('Mozzarella', 'Vallelata', 'mozzarella', -2), p('Petto di pollo', 'Aia', 'pollo', 0), p('Zucchine', '', 'zucchine', 1, 3, 'frigo', true), p('Spinaci', '', 'spinaci', 1, 1, 'frigo', true),
  p('Latte intero', 'Granarolo', 'latte', 2, 2), p('Uova', '', 'uova', 3, 6), p('Ricotta', 'Santa Lucia', 'ricotta', 4), p('Yogurt greco', 'Fage', 'yogurt', 7, 2),
  p('Prosciutto cotto', 'Rovagnati', 'salumi', 9), p('Parmigiano Reggiano', '', 'formaggio', 29), p('Piselli finissimi', 'Findus', 'surgelati', 227, 1, 'freezer'),
  p('Gelato alla crema', '', 'gelato', 120, 1, 'freezer', true), p('Passata di pomodoro', 'Mutti', 'passata', 429, 3, 'dispensa'), p('Riso Carnaroli', 'Scotti', 'riso', 507, 1, 'dispensa'),
  p('Caffè macinato', 'Lavazza', 'caffe', 210, 2, 'dispensa'),
])
console.log('Fatto. Email e password sono in prove/frigo-di-prova.ts')
