import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import AppNavigator from './components/AppNavigator'
import ErrorBoundary from './components/ErrorBoundary'
import { ThemeProvider } from './theme/ThemeContext'

// Fuentes self-hosted (fontsource) — funcionan sin conexión (PWA).
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'

import './index.css'
import './theme/theme.css'
import './theme/refactor.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <HashRouter>
          <AppNavigator />
        </HashRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)

// El registro del Service Worker y la detección de actualizaciones se gestionan
// en NotificationCenter (lib/pwa.ts) para notificar al usuario y permitir instalar.