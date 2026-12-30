import { type Categoria, semplice } from './categorie.ts'
import { rigaDiTesto } from './testo.ts'

export const MASSIMO_NOME = 80
export interface VoceSpesa { id: string; nome: string; categoria: Categoria; comprata: boolean }

/** Come si scrive nella lista: una riga sola, con la maiuscola. */
export function nomeVoce(scritto: string): string {
  const nome = rigaDiTesto('Nome', MASSIMO_NOME).parse(scritto)
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}
/** "caffe" e "Caffè" sono la stessa cosa. */
export const voceCon = <V extends { nome: string }>(voci: readonly V[], nome: string): V | undefined => voci.find((v) => semplice(v.nome) === semplice(nome))
