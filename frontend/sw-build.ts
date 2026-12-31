import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { type Plugin, transformWithOxc } from 'vite'

/** Il lettore pesa 1 MB e si conserva la prima volta che serve; le licenze si leggono con la rete. */
const FUORI = /^(index\.html|sw\.js|.*\.(txt|wasm|map))$/

/** Tutto ciò che si pubblica, meno le eccezioni: un file nuovo in public/ entra da solo. "./" è la pagina. */
export function daConservare(cartella: string): string[] {
  const file = readdirSync(cartella, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(join(cartella, '/').length).replaceAll('\\', '/'))
  return ['./', ...file.filter((f) => !FUORI.test(f)).sort()]
}

/** I file del sito che la pagina chiede. */
export const citati = (pagina: string, base: string) =>
  Array.from(pagina.matchAll(/(?:src|href)="([^"]+)"/g), ([, f = '']) => f).filter((f) => f.startsWith(base)).map((f) => f.slice(base.length))

export async function compila(versione: string, file: readonly string[]): Promise<string> {
  const { code } = await transformWithOxc(readFileSync(join(import.meta.dirname, 'src/sw.ts'), 'utf8'), 'sw.ts', { sourcemap: false, target: 'chrome111' })
  return `const VERSIONE = ${JSON.stringify(versione)}, DA_CONSERVARE = ${JSON.stringify(file)};\n${code}`
}

/** Scrive sw.js nella cartella pubblicata. La versione viene dal contenuto: se non cambia niente, nessun telefono riscarica niente. */
export async function scriviSw(cartella: string, base: string): Promise<void> {
  const file = daConservare(cartella)
  const mancano = citati(readFileSync(join(cartella, 'index.html'), 'utf8'), base).filter((f) => !file.includes(f))
  if (mancano.length > 0) throw new Error(`La pagina chiede file che senza rete non ci sarebbero: ${mancano.join(', ')}`)
  const impronta = createHash('sha256').update(await compila('', file))
  for (const f of file) impronta.update(f).update(readFileSync(join(cartella, f === './' ? 'index.html' : f)))
  writeFileSync(join(cartella, 'sw.js'), await compila(impronta.digest('hex').slice(0, 10), file))
}

/** sw.js si scrive alla fine, quando nella cartella ci sono già tutti i file. */
export function serviceWorker(): Plugin {
  let cartella = '', base = ''
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(c) { cartella = resolve(c.root, c.build.outDir); base = c.base },
    writeBundle: { order: 'post', handler: () => scriviSw(cartella, base) },
  }
}
