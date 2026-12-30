import { prepareZXingModule, purgeZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasm from 'zxing-wasm/reader/zxing_reader.wasm?url'

/** Il lettore pesa un megabyte: questo file si importa solo quando si apre la fotocamera. Il .wasm viene dal nostro sito. */
export async function prepara() {
  try {
    await prepareZXingModule({ overrides: { locateFile: () => wasm }, fireImmediately: true })
  } catch (e) {
    purgeZXingModule() // Altrimenti "Riprova" ritroverebbe lo stesso errore.
    throw e
  }
}
export async function leggi(immagine: ImageData): Promise<string | null> {
  const [trovato] = await readBarcodes(immagine, { formats: ['EAN13', 'EAN8', 'UPCA'], maxNumberOfSymbols: 1, tryInvert: false })
  return trovato?.text ?? null
}
