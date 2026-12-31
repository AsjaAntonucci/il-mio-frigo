import { z } from 'zod'
import type { Articolo } from '@/dominio/articolo.ts'
import { ErroreDati, erroreDati } from './errori.ts'
import { correggi as cambia, richieste } from './richieste.ts'
import { supabase } from './supabase.ts'

export type Esito = 'consumato' | 'buttato'
const CHIAVE = { queryKey: ['articoli'] }
const schema = z.object({ rimasti: z.number(), registrati: z.number() })
const correggi = (come: (prima: Articolo[]) => Articolo[]) => { cambia<Articolo[]>('articoli', (prima) => prima && come(prima)) }

async function manda(p_id: string, p_articolo: string, p_esito: Esito, p_quantita: number) {
  const r = await supabase.rpc('registra_esito', { p_id, p_articolo, p_esito, p_quantita }).abortSignal(AbortSignal.timeout(10_000))
  if (r.error) throw erroreDati(r.error, r.status)
  return schema.parse(r.data)
}

/**
 * Toglie dal frigo ciò che si è consumato o buttato. Si vede subito; se il server non ce la fa torna com'era e lancia ErroreDati.
 * Il numero del movimento lo crea il telefono: se la risposta si perde si ritenta con lo stesso, e non si conta due volte.
 */
export async function registraEsito(a: Articolo, esito: Esito, quantita: number): Promise<{ movimento: string; rimasti: number }> {
  const movimento = crypto.randomUUID()
  // Una lettura già in viaggio rimetterebbe il prodotto sul ripiano.
  await richieste.cancelQueries(CHIAVE)
  correggi((prima) => prima.flatMap((x) => (x.id !== a.id ? [x] : x.quantita > quantita ? [{ ...x, quantita: x.quantita - quantita }] : [])))
  try {
    const tenta = () => manda(movimento, a.id, esito, quantita)
    const r = await tenta().catch((e: unknown) => { if (e instanceof ErroreDati && e.tipo === 'rete') return tenta(); throw e })
    if (r.registrati === 0) {
      correggi((prima) => prima.filter((x) => x.id !== a.id))
      throw new ErroreDati('sparito')
    }
    return { movimento, rimasti: r.rimasti }
  } catch (e) {
    if (!(e instanceof ErroreDati && e.tipo === 'sparito')) correggi((prima) => [...prima.filter((x) => x.id !== a.id), a])
    throw e
  } finally {
    void richieste.invalidateQueries(CHIAVE)
  }
}

/** Rimette ciò che si era tolto. Ripeterlo non aggiunge niente. */
export async function annullaEsito(movimento: string): Promise<void> {
  const { error, status } = await supabase.rpc('annulla_esito', { p_movimento: movimento }).abortSignal(AbortSignal.timeout(15_000))
  if (error) throw erroreDati(error, status)
  await richieste.invalidateQueries(CHIAVE)
}
