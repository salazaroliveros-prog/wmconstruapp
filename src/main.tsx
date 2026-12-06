import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import AppNavigator from './components/AppNavigator'
import ErrorBoundary from './components/ErrorBoundary'
import './index.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <AppNavigator />
      </HashRouter>
    </ErrorBoundary>
  </React.StrictMode>
)

// El registro del Service Worker y la detección de actualizaciones se gestionan
// en NotificationCenter (lib/pwa.ts) para notificar al usuario y permitir instalar.