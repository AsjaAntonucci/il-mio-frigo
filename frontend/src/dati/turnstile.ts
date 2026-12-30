interface Opzioni {
  sitekey: string
  language: string
  theme: 'light'
  size: 'flexible' | 'compact'
  appearance: 'interaction-only'
  callback: (gettone: string) => void
  'expired-callback': () => void
  'error-callback': () => boolean
}
export interface Turnstile {
  render: (dove: HTMLElement, opzioni: Opzioni) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window { turnstile?: Turnstile }
}

const INDIRIZZO = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let inCorso: Promise<Turnstile> | null = null

/** Carica una volta sola. Se non riesce, la chiamata seguente ci riprova. */
export function caricaTurnstile(): Promise<Turnstile> {
  inCorso ??= new Promise<Turnstile>((riuscito, fallito) => {
    const s = document.createElement('script')
    const basta = () => { s.remove(); inCorso = null; fallito(new Error('Turnstile non caricato')) }
    const limite = setTimeout(basta, 10_000)
    s.src = INDIRIZZO
    s.onerror = () => { clearTimeout(limite); basta() }
    s.onload = () => { clearTimeout(limite); if (window.turnstile) riuscito(window.turnstile); else basta() }
    document.head.append(s)
  })
  return inCorso
}
