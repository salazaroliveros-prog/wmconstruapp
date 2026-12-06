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

// Register service worker for PWA functionality under the app base path
// (GitHub Pages project site: /wmconstruapp/).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = new URL('service-worker.js', document.baseURI).toString()
    navigator.serviceWorker.register(swUrl).then((registration) => {
      console.log('Service Worker registered with scope:', registration.scope)
    }).catch((error) => {
      console.error('Service Worker registration failed:', error)
    })
  })
}