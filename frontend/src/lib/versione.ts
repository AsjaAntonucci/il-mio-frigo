import { useSyncExternalStore } from 'react'

const ORA = 3_600_000, RISPOSTA = 4000

let pronta = false, inCorso = false
let registrazione: ServiceWorkerRegistration | undefined
const ascolti = new Set<() => void>()
const segna = () => { pronta = true; for (const f of ascolti) f() }
const ascolta = (f: () => void) => { ascolti.add(f); return () => { ascolti.delete(f) } }

/** Fa aprire l'app anche senza rete e si accorge delle versioni nuove. Solo nell'app compilata; dove non si può, l'app funziona lo stesso. */
export function registra() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // Si guarda subito: la 3.1 non ha memorie "casa4-", e chi arriva da lì ha già davanti la versione nuova.
  const giaNostra = caches.keys().then((nomi) => nomi.some((n) => n.startsWith('casa4-')), () => false)
  // Un'altra scheda ha già fatto passare alla versione nuova.
  navigator.serviceWorker.addEventListener('controllerchange', () => { void giaNostra.then((si) => { if (si) segna() }) })
  // Dopo il caricamento: scaricare i file da conservare non deve rallentare la prima apertura.
  const parti = () => { giaNostra.then(prepara).catch(() => { /* Navigazione privata o blocco del browser. */ }) }
  if (document.readyState === 'complete') parti()
  else window.addEventListener('load', parti, { once: true })
}

async function prepara(giaNostra: boolean) {
  const r = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  registrazione = r
  let ceNEraUna = giaNostra && r.active !== null
  let seguita: ServiceWorker | null = null
  const segui = () => {
    // La prima installazione può essere annunciata due volte.
    const nuova = r.installing
    if (!nuova || nuova === seguita) return
    seguita = nuova
    nuova.addEventListener('statechange', () => {
      if (nuova.state === 'redundant') return
      if (ceNEraUna) segna()
      ceNEraUna = true
    }, { once: true })
  }
  if (ceNEraUna && r.waiting) segna()
  segui()
  r.addEventListener('updatefound', segui)

  // Il browser controlla quando si apre la pagina, ma sul telefono l'app resta aperta per giorni.
  let ultima = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < ORA) return
    ultima = Date.now()
    r.update().catch(() => { /* Senza rete: si riprova più tardi. */ })
  })
}

/** Ricarica solo questa scheda, e solo perché qualcuno l'ha chiesto. */
function aggiorna() {
  if (inCorso) return
  inCorso = true
  const attesa = registrazione?.waiting
  if (!attesa) { location.reload(); return }
  let fatto = false
  const ricarica = () => { if (!fatto) { fatto = true; location.reload() } }
  navigator.serviceWorker.addEventListener('controllerchange', ricarica)
  setTimeout(ricarica, RISPOSTA)
  attesa.postMessage('passa')
}

export const useVersioneNuova = () => ({ pronta: useSyncExternalStore(ascolta, () => pronta), aggiorna })
