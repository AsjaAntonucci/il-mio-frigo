import { CATALOGO, type Categoria } from '@/dominio/categorie.ts'
import { FORME } from './forme.ts'
import { MANO } from './mano.ts'
import { ORIGINALI } from './originali.ts'
import { SEGNI } from './segni.ts'

const TUTTI = new Map(Object.entries({ ...ORIGINALI, ...MANO, ...SEGNI }))
const pronti = new Map<Categoria, string>()

/** "vasetto #C9541F/#3F5D68 peperoncini": contenitore, colore, eventuale secondo colore, contenuto. */
function componi(testo: string): string {
  const [forma = '', colori = '', contenuto = ''] = testo.split(' '), [primo = '', secondo] = colori.split('/')
  return FORME[forma]?.(primo, secondo, interno(contenuto)) ?? ''
}
/** Il contenuto di un'etichetta può essere un simbolo o il disegno di un'altra categoria. */
const interno = (chiave: string): string => (chiave === '' ? '' : (TUTTI.get(chiave) ?? componi(CATALOGO.di(chiave).icona)))

/** Il disegno di una categoria, senza il contorno svg. Chi non è nel catalogo ha quello di "Altro". */
export function disegnoDi(c: Categoria): string {
  const voce = CATALOGO.di(c)
  let d = pronti.get(voce.chiave)
  if (d === undefined) {
    d = voce.icona ? componi(voce.icona) : (MANO[voce.chiave] ?? ORIGINALI[voce.chiave] ?? '')
    pronti.set(voce.chiave, d)
  }
  return d
}
