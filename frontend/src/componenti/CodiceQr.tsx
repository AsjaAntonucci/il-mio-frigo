import { useEffect, useState } from 'react'

interface Disegno { testo: string; lato: number; tratto: string }

/** Il codice è sempre scuro su chiaro, anche con il tema scuro: le fotocamere lo leggono così. */
export function CodiceQr({ testo, nome }: { testo: string; nome: string }) {
  const [disegno, disegna] = useState<Disegno | 'rotto'>()
  useEffect(() => {
    let vale = true
    // La libreria pesa: si scarica solo quando serve un codice.
    import('uqr').then(({ encode }) => {
      const { size, data } = encode(testo, { ecc: 'M', border: 4 })
      const tratto = data.map((riga, y) => riga.map((scuro, x) => (scuro ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')
      if (vale) disegna({ testo, lato: size, tratto })
    }).catch(() => { if (vale) disegna('rotto') })
    return () => { vale = false }
  }, [testo])
  if (disegno === 'rotto') return <p role="alert" className="font-semibold text-scaduto">Non riesco a disegnare il codice. Manda il link.</p>
  // Mai più alto dello spazio sopra i pulsanti: con il telefono in orizzontale deve vedersi intero.
  return (
    <div className="mx-auto aspect-square w-full max-w-[min(15rem,100dvh-7.5rem)]">
      {disegno?.testo === testo && (
        <svg role="img" aria-label={nome} viewBox={`0 0 ${disegno.lato} ${disegno.lato}`} shapeRendering="crispEdges" className="block size-full">
          <rect width={disegno.lato} height={disegno.lato} fill="#fff" />
          <path d={disegno.tratto} fill="#000" />
        </svg>
      )}
    </div>
  )
}
