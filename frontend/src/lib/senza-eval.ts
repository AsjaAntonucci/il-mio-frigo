import { z } from 'zod'

/** Zod prova a generare codice: la nostra politica dei contenuti lo vieta e Firefox lo segnala come errore. Va importato per primo. */
z.config({ jitless: true })
