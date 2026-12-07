import './migrateLegacyStorage'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'

import '@fontsource-variable/inter'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
// The fonts players may read in scene texts (see features/display/text/fonts.ts).
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/im-fell-english/latin-400.css'
import '@fontsource/medievalsharp/latin-400.css'
import '@fontsource/uncial-antiqua/latin-400.css'

import { App } from '@/app/App'
import { migrateLegacyData } from '@/infra/storage/legacyMigration'
import '@/shared/i18n'
import './index.css'

registerSW({ immediate: true })

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

// The library must sit under its current name before any page reads it.
void migrateLegacyData().then(() => {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
