import { useState } from 'react'
import { useFinestra } from '@/componenti/Finestra.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import type { Articolo } from '@/dominio/articolo.ts'
import { daArticolo } from '@/dominio/bozza.ts'
import { Scheda } from './Scheda.tsx'

export function Modifica({ articolo }: { articolo: Articolo }) {
  const { chiudi } = useFinestra(), avvisa = useMessaggio()
  // Com'era aprendo: se intanto l'elenco si aggiorna, ciò che si sta scrivendo non cambia.
  const [{ bozza, versione }] = useState(() => ({ bozza: daArticolo(articolo), versione: articolo.versione }))
  return <Scheda bozza={bozza} origine="modifica" versione={versione} onAnnulla={() => { void chiudi() }} onSalvato={(a) => { void chiudi().then(() => { avvisa(`${a.nome}: modificato`) }) }} />
}
