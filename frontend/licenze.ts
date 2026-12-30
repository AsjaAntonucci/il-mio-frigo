import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const leggi = (percorso: string) => readFileSync(new URL(percorso, import.meta.url), 'utf8').trim()
/** Lasciano nell'app il loro stile, non codice: tra i moduli non compaiono. */
const STILI = ['tailwindcss', 'tw-animate-css', 'shadcn']

function pacchetto(cartella: string): string {
  const { name, version, license } = JSON.parse(readFileSync(join(cartella, 'package.json'), 'utf8')) as { name: string; version: string; license?: string }
  const file = readdirSync(cartella).find((f) => /^licen[sc]e/i.test(f))
  if (!file) throw new Error(`${name}: manca il testo della licenza`)
  return `${name} ${version} (${license ?? 'vedi sotto'})\n\n${readFileSync(join(cartella, file), 'utf8').trim()}`
}

/** licenze.txt: i testi di tutto ciò che finisce davvero nell'app. Le licenze chiedono di portarli con sé. */
export const licenze: Plugin = {
  name: 'licenze',
  apply: 'build',
  generateBundle(_, uscita) {
    const cartelle = new Set(STILI.map((s) => join(import.meta.dirname, 'node_modules', s)))
    const usati = Object.values(uscita).flatMap((f) => (f.type === 'chunk' ? Object.entries(f.modules).filter(([, m]) => m.renderedLength > 0).map(([id]) => id) : []))
    for (const id of usati) {
      const cartella = /^\0?(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/?]+)/.exec(id)?.[1]
      if (cartella && existsSync(join(cartella, 'package.json'))) cartelle.add(join(cartella))
    }
    const testi = [...new Set([...cartelle].map(pacchetto))].sort((a, b) => a.localeCompare(b))
    testi.push(
      `ZXing-C++ (Apache-2.0), dentro zxing-wasm: https://github.com/zxing-cpp/zxing-cpp\n\n${leggi('./licenze-testi/apache-2.0.txt')}`,
      `Caratteri (OFL-1.1)\n\n${leggi('./public/licenza-caratteri.txt')}`,
    )
    this.emitFile({ type: 'asset', fileName: 'licenze.txt', source: `Il mio frigo: licenze dei programmi e dei caratteri usati\n\n${testi.join(`\n\n${'-'.repeat(72)}\n\n`)}\n` })
  },
}
