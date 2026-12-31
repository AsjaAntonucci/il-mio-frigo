import type { ReactNode } from 'react'
import type { Categoria } from '@/dominio/categorie.ts'
import { BarraAzioni } from './BarraAzioni.tsx'
import { IconaProdotto } from './IconaProdotto.tsx'

const RUOLO = { caricamento: 'status', vuoto: undefined, errore: 'alert', 'senza-rete': 'status' } as const

interface Proprieta {
  tipo: keyof typeof RUOLO
  titolo: string
  testo?: string | undefined
  /** Un <Bottone>: finisce nella barra in basso, come in ogni altra schermata. */
  azione?: ReactNode
  /** Per un elenco vuoto: che cosa potrebbe starci. */
  icone?: readonly Categoria[]
}

/** Quello che si vede al posto del contenuto: che cosa succede e che cosa fare. */
export function Stato({ tipo, titolo, testo, azione, icone }: Proprieta) {
  return (
    <>
      <section role={RUOLO[tipo]} className="mb-5 max-w-[60ch] py-4">
        {icone && <div className="vuoto" aria-hidden="true">{icone.map((c) => <IconaProdotto key={c} nome="" categoria={c} misura={56} />)}</div>}
        <h2 className="text-[1.375rem]">{titolo}</h2>
        {testo && <p className="mt-1">{testo}</p>}
      </section>
      {azione && <BarraAzioni>{azione}</BarraAzioni>}
    </>
  )
}
