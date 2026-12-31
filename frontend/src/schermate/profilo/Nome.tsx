import { useState } from 'react'
import { BarraAzioni } from '@/componenti/BarraAzioni.tsx'
import { Bottone } from '@/componenti/Bottone.tsx'
import { Campo } from '@/componenti/Campo.tsx'
import { useFinestra } from '@/componenti/Finestra.tsx'
import { useMessaggio } from '@/componenti/Messaggio.tsx'
import { messaggioErrore } from '@/dati/errori.ts'
import { schemaNome } from '@/dominio/account.ts'

interface Proprieta {
  titolo: string
  valore: string
  /** Salva il nome e dice con quale frase avvisare. */
  onSalva: (nome: string) => Promise<string>
}

/** Il contenuto della finestra che cambia un nome, di una persona o del frigo. */
export function Nome({ titolo, valore, onSalva }: Proprieta) {
  const { chiudi } = useFinestra(), avvisa = useMessaggio()
  const [nome, scrivi] = useState(valore)
  const [errore, segnala] = useState<{ testo: string; dove: 'campo' | 'invio' }>()
  const [inCorso, segnaCorso] = useState(false)
  const invia = async () => {
    const letto = schemaNome.safeParse(nome)
    if (!letto.success) { segnala({ testo: letto.error.issues[0]?.message ?? '', dove: 'campo' }); return }
    if (letto.data === valore) { void chiudi(); return }
    segnala(undefined)
    segnaCorso(true)
    try {
      const fatto = await onSalva(letto.data)
      await chiudi()
      avvisa(fatto)
    } catch (e) {
      segnala({ testo: messaggioErrore(e), dove: 'invio' })
      segnaCorso(false)
    }
  }
  return (
    <form noValidate className="contents" aria-busy={inCorso} onSubmit={(e) => { e.preventDefault(); if (!inCorso) void invia() }}>
      <div className="corpo">
        <h2 tabIndex={-1} data-fuoco="" className="text-[1.375rem] outline-none wrap-anywhere">{titolo}</h2>
        <Campo etichetta="Nome" autoComplete="off" maxLength={40} value={nome} errore={errore?.dove === 'campo' ? errore.testo : undefined} onChange={(e) => { scrivi(e.target.value); segnala(undefined) }} />
        <p role="alert" className="font-semibold text-scaduto empty:hidden">{errore?.dove === 'invio' ? errore.testo : undefined}</p>
      </div>
      <BarraAzioni>
        <Bottone tipo="annulla" onClick={() => { void chiudi() }}>Annulla</Bottone>
        <Bottone tipo="conferma" type="submit" rete>{inCorso ? 'Un momento…' : 'Salva'}</Bottone>
      </BarraAzioni>
    </form>
  )
}
