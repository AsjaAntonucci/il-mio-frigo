import { type ComponentProps, useId, useState } from 'react'

interface Proprieta extends Omit<ComponentProps<'input'>, 'className' | 'style' | 'id'> {
  etichetta: string
  aiuto?: string | undefined
  errore?: string | undefined
}

/** Etichetta sempre visibile sopra, errore sotto il campo a cui si riferisce. */
export function Campo({ etichetta, aiuto, errore, ...resto }: Proprieta) {
  const id = useId()
  const note = [errore && `${id}-errore`, aiuto && `${id}-aiuto`].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">{etichetta}</label>
      <input
        type="text"
        {...resto}
        id={id}
        aria-invalid={errore ? true : undefined}
        aria-describedby={note || undefined}
        className="min-h-12.5 w-full min-w-0 rounded-lg border-2 border-input bg-card px-3.5 py-2 aria-invalid:border-scaduto"
      />
      {errore && <p id={`${id}-errore`} className="font-semibold text-scaduto">{errore}</p>}
      {aiuto && <p id={`${id}-aiuto`} className="text-[0.9375rem] text-muted-foreground">{aiuto}</p>}
    </div>
  )
}

export function CampoPassword(proprieta: Omit<Proprieta, 'type'>) {
  const [visibile, mostra] = useState(false)
  return (
    <div>
      <Campo {...proprieta} type={visibile ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} />
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5">
        <input type="checkbox" checked={visibile} onChange={(e) => { mostra(e.target.checked) }} className="size-6" />
        Mostra la password
      </label>
    </div>
  )
}
