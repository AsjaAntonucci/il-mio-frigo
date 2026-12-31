import { cva } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { useSenzaRete } from '@/dati/rete.ts'

const stile = cva(
  'inline-flex min-h-12.5 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 px-4.5 py-2 text-center font-semibold transition-[scale,filter] duration-150 hover:brightness-92 active:scale-97 disabled:cursor-not-allowed disabled:border-border disabled:bg-border disabled:text-foreground disabled:brightness-100 disabled:active:scale-100',
  {
    variants: {
      tipo: {
        conferma: 'border-conferma bg-conferma text-conferma-foreground',
        modifica: 'border-modifica bg-modifica text-modifica-foreground',
        annulla: 'border-annulla bg-card text-annulla',
        elimina: 'border-elimina bg-elimina text-elimina-foreground',
        neutro: 'border-input bg-card text-card-foreground aria-pressed:border-(--ripiano-presto) aria-pressed:bg-(--ripiano-presto) aria-pressed:text-foreground',
      },
    },
  },
)

/** Pieno = fa qualcosa; solo contorno = lascia tutto com'è. */
export type TipoBottone = 'conferma' | 'modifica' | 'annulla' | 'elimina' | 'neutro'
export interface ProprietaBottone extends Omit<ComponentProps<'button'>, 'className' | 'style'> {
  tipo: TipoBottone
  /** Dà lo stesso aspetto all'elemento contenuto, per esempio un collegamento. */
  asChild?: boolean
  /** Scrive sul server: senza rete si spegne, e <BarraAzioni> dice perché. Per un collegamento (asChild) non vale. */
  rete?: boolean
}

/** Unico modo di fare un pulsante. Per inviare un modulo serve type="submit". */
export function Bottone({ tipo, asChild = false, rete = false, ...resto }: ProprietaBottone) {
  const senzaRete = useSenzaRete()
  if (asChild) return <Slot.Root {...resto} data-tipo={tipo} className={stile({ tipo })} />
  return <button type="button" {...resto} {...(rete && senzaRete && { disabled: true })} data-tipo={tipo} className={stile({ tipo })} />
}
