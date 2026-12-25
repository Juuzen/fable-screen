import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'

import '@fontsource-variable/inter'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/antonio/latin-700.css'
import './fonts/interface.css'
import './fonts/styles.css'
import './fonts/fabula-ultima-icons.css'
// The fonts players may read in scene texts (see features/display/text/fonts.ts).
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/im-fell-english/latin-400.css'
import '@fontsource/medievalsharp/latin-400.css'
import '@fontsource/uncial-antiqua/latin-400.css'
import './fonts/credit-valley.css'
import '@fontsource/pt-sans-narrow/latin-700.css'

import { App } from '@/app/App'
import '@/shared/i18n'
import { startTheme } from '@/shared/theme/themeStore'
import './index.css'

registerSW({ immediate: true })
startTheme()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
