import { useCatalogo } from '@/dati/catalogo.ts'
import { type Categoria, categoriaValida } from '@/dominio/categorie.ts'
import { useDisegni } from './icone/carica.ts'

/** In px: ingrandendo il testo lo spazio va alle parole, non ai disegni. */
const MISURE = { 40: 'size-[40px]', 52: 'size-[52px]', 56: 'size-[56px]', ripiano: 'size-(--icona)' } as const

interface Proprieta {
  nome: string
  categoria: Categoria
  /** Scelta a mano: vince sul nome. */
  icona?: Categoria | null
  misura?: keyof typeof MISURE
}

/** Decorativa: il nome del prodotto è sempre scritto accanto. Finché il disegno non arriva tiene il posto. */
export function IconaProdotto({ nome, categoria, icona, misura = 40 }: Proprieta) {
  const disegna = useDisegni(), catalogo = useCatalogo()
  const chiave = icona && categoriaValida(icona) ? icona : catalogo.iconaPer(nome, categoria)
  // L'unico posto dove si inserisce codice scritto: sono solo i nostri disegni, scelti per chiave.
  return <svg viewBox="0 0 64 64" aria-hidden="true" data-icona={chiave} className={`block flex-none ${MISURE[misura]}`} dangerouslySetInnerHTML={{ __html: disegna?.(chiave) ?? '' }} />
}
