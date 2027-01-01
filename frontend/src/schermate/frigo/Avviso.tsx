import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import { CHIAVE_AVVISI } from '@/dati/copia.ts'
import type { Articolo } from '@/dominio/articolo.ts'
import { daAvvisare, fraseAvviso, segnaVisti, type Visti } from '@/dominio/avvisi.ts'
import type { DataIso } from '@/dominio/date.ts'

const schema = z.record(z.string(), z.string())
function leggiVisti(): Visti {
  try { return schema.parse(JSON.parse(localStorage.getItem(CHIAVE_AVVISI) ?? '{}')) } catch { return {} }
}

/**
 * Aprendo il frigo, ciò che da poco è scaduto o sta per scadere: una volta per soglia, persona e dispositivo.
 * Resta finché si guarda il frigo, e segue ciò che si consuma o si butta. Mentre si cerca altro si nasconde.
 */
export function Avviso({ articoli, oggi, nascosto }: { articoli: readonly Articolo[]; oggi: DataIso; nascosto: boolean }) {
  const [visti] = useState(leggiVisti)
  const frase = useMemo(() => fraseAvviso(daAvvisare(articoli, visti, oggi), oggi), [articoli, visti, oggi])
  useEffect(() => {
    try { localStorage.setItem(CHIAVE_AVVISI, JSON.stringify(segnaVisti(articoli, oggi))) } catch { /* Senza spazio l'avviso si ripete, e basta. */ }
  }, [articoli, oggi])
  return !nascosto && frase && <p className="avviso">{frase}</p>
}
