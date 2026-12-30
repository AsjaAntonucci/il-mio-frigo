import { useCallback, useEffect, useState } from 'react'
import { NavigationType, useLocation, useNavigate, useNavigationType } from 'react-router'
import type { Posto } from '@/dominio/categorie.ts'
import { type Filtri, postoDa } from '@/dominio/filtro.ts'

export const indirizzo = ({ testo, posto }: Filtri) => {
  const p = new URLSearchParams()
  if (posto) p.set('posto', posto)
  if (testo.trim()) p.set('cerca', testo.trim())
  return p.toString()
}
const SCRITTO_QUI = 'filtri'

/**
 * Filtri e ricerca stanno nell'indirizzo: aprendo un prodotto e tornando indietro si ritrovano.
 * Il testo si scrive nell'indirizzo dopo una breve pausa: Safari blocca chi lo cambia a ogni lettera.
 */
export function useFiltri() {
  const { key, search, state } = useLocation() as { key: string; search: string; state: unknown }
  const vai = useNavigate(), azione = useNavigationType()
  const parametri = new URLSearchParams(search)
  const posto = postoDa(parametri.get('posto')), cerca = parametri.get('cerca') ?? ''
  const [testo, scrivi] = useState(cerca)
  // Gli indirizzi scritti a mano hanno tutti la stessa chiave: serve anche il testo.
  const [vista, segnaVista] = useState(key + search)
  if (key + search !== vista) {
    segnaVista(key + search)
    // Indirizzo cambiato da altri (menu, Indietro, un collegamento): vale quello.
    if (state !== SCRITTO_QUI || azione === NavigationType.Pop) scrivi(cerca)
  }

  // Cambia solo i filtri, mai la pagina: un prodotto aperto resta aperto.
  const applica = useCallback((f: Filtri) => { void vai({ search: indirizzo(f) }, { replace: true, state: SCRITTO_QUI }) }, [vai])
  const inSospeso = testo.trim() !== cerca
  useEffect(() => {
    if (!inSospeso) return
    const timer = setTimeout(() => { applica({ testo, posto }) }, 300)
    return () => { clearTimeout(timer) }
  }, [inSospeso, testo, posto, applica])

  return {
    testo,
    posto,
    scrivi,
    scegli: (nuovo: Posto | null) => { applica({ testo, posto: nuovo }) },
    togli: () => { scrivi(''); applica({ testo: '', posto: null }) },
    applica,
  }
}
