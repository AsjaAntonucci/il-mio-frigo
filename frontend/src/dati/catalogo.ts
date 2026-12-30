import { createContext, use } from 'react'
import { CATALOGO, type Catalogo } from '@/dominio/categorie.ts'

/** Le categorie comuni finché quelle del frigo non sono arrivate (categorie.tsx). */
export const ContestoCatalogo = createContext<Catalogo>(CATALOGO)
export const useCatalogo = (): Catalogo => use(ContestoCatalogo)
