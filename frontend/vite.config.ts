import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { licenze } from './licenze.ts'
import { serviceWorker } from './sw-build.ts'

/** Solo in sviluppo: stili inseriti da Vite e aggiornamento a caldo. */
function politicaInSviluppo(): Plugin {
  return {
    name: 'politica-in-sviluppo',
    apply: 'serve',
    transformIndexHtml: (html) =>
      html
        .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
        .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
        .replace("connect-src 'self'", "connect-src 'self' ws://localhost:* ws://127.0.0.1:*"),
  }
}

/** Campionario: i componenti con dati finti, con la stessa pagina e la stessa politica dell'app. Non si pubblica mai. */
const campionario: Plugin = {
  name: 'campionario',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.tsx', '/campionario/main.tsx') },
}

export default defineConfig(({ mode }) => ({
  base: '/il-mio-frigo/',
  plugins: [react(), tailwindcss(), politicaInSviluppo(), licenze, mode === 'campionario' ? campionario : serviceWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: mode === 'production' ? 'dist' : `dist-${mode}`, target: ['chrome111', 'edge111', 'safari16.4', 'firefox128'] },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'sw-build.test.ts'], setupFiles: ['src/pulizia.test-setup.ts'], restoreMocks: true },
}))
