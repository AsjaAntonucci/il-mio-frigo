import './lib/senza-eval.ts'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { caricaDisegni } from './componenti/icone/carica.ts'
import { fuocoAlTocco } from './lib/fuoco.ts'
import { registra } from './lib/versione.ts'
import './index.css'

const radice = document.getElementById('root')
if (!radice) throw new Error('Manca #root in index.html')
fuocoAlTocco()
void caricaDisegni()
registra()
createRoot(radice).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
