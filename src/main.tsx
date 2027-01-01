import { createRoot } from 'react-dom/client'
import '@fontsource-variable/atkinson-hyperlegible-next/index.css'
import '@fontsource-variable/fraunces/index.css'
import '@fontsource-variable/gabarito/index.css'
import '@fontsource/young-serif/index.css'
import '@fontsource-variable/pixelify-sans/index.css'
import '@fontsource-variable/grenze-gotisch/index.css'
import './styles.css'
import { App } from './App'
import { startAccounts } from './data/sync'

if (!__PREVIEW__) {
  void startAccounts().catch(() => undefined)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => undefined)
}
createRoot(document.getElementById('root')!).render(<App />)
