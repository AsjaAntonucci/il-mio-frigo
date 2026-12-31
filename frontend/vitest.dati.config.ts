import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/** Lettura e scrittura contro il database locale vero: npx supabase start, poi npm run test:dati. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['prove/**/*.test.ts'], setupFiles: ['prove/navigatore.ts'], testTimeout: 15_000, hookTimeout: 30_000 },
})
