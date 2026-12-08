import React, { useState, useRef, useEffect } from 'react'
import type { InternalUser } from './auth/internalAuth'
import { clearInternalSession } from './auth/internalAuth'
import { appModules } from './routes/moduleCatalog'
import ModuleView from './routes/ModuleView'
import Dashboard from './routes/Dashboard'
import Logo from './components/Logo'
import { currentPeriodLabel } from './lib/format'
import { isFirebaseConfigured } from './firebase'
import { APPEARANCE_OPEN_EVENT } from './lib/events'
import './App.css'

interface AppProps {
  user: InternalUser | null
  moduleId?: string
  /** Cuando la app ya está dentro de un shell (p. ej. AppNavigator),
   * renderiza solo el contenido del módulo para no duplicar sidebar/topbar. */
  shell?: boolean
}

const App: React.FC<AppProps> = ({ user, moduleId = 'dashboard', shell = true }) => {
  const activeModule = appModules.find((module) => module.id === moduleId) ?? appModules[0]
  const period = currentPeriodLabel()
  const userLabel = user?.email || `UID: ${user?.uid ?? 'No autenticado'}`
  const remoteReady = isFirebaseConfigured()
  const [navOpen, setNavOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)

  const handleLogout = async () => {
    await clearInternalSession()
    // HashRouter: navegar a la raíz mediante el hash (sin recarga de página).
    window.location.hash = '/'
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavOpen(false)
    }
    if (navOpen) {
      document.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [navOpen])

  const isDashboard = moduleId === 'dashboard'

  const content = isDashboard ? (
    <Dashboard userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
  ) : (
    <ModuleView module={activeModule} userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
  )

  const footer = (
    <footer id="contact" className="app-footer">
      <p>
        {user ? `Usuario: ${user.email || 'UID: ' + user.uid}` : 'No autenticado'}
        {' '}| React + Vite | {period}
      </p>
      <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
    </footer>
  )

  // Cuando se usa dentro de AppNavigator, este componente ya provee el shell
  // (sidebar + topbar). Renderizamos solo el contenedor de contenido para no
  // duplicar sidebar/topbar, pero sí conservamos el footer.
  if (!shell) {
    return (
      <div className="app-container">
        {content}
        {footer}
      </div>
    )
  }

  const topbarTitle = isDashboard ? 'Espacio de operaciones' : 'Módulo'

  return (
    <div className="app-shell">
      <aside className={`sidebar${isDashboard ? ' id="sidebar"' : ''}`} role="navigation" aria-label="Navegación principal">
        <div className="nav-brand">
          <Logo style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'rgba(255,255,255,0.92)', padding: 3, boxShadow: 'var(--shadow-md)' }} />
          <div>
            <strong style={{ color: '#fff', letterSpacing: '0.04em', fontSize: 'var(--text-base)' }}>wmconstruapp</strong>
            <span style={{ display: 'block', color: 'var(--brand-gold-soft)', fontSize: 'var(--text-xs)' }}>Gestión de obra</span>
          </div>
        </div>
        <nav className="primary-nav" aria-label="Módulos">
          <ul>
            {appModules.map((module) => (
              <li key={module.id}>
                <a
                  href={`/#${module.id}`}
                  aria-current={module.id === moduleId ? 'page' : undefined}
                  style={{ color: module.id === moduleId ? '#fff' : 'rgba(247,249,252,0.72)' }}
                >
                  <span aria-hidden="true" />
                  {module.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <button className="btn-logout" onClick={handleLogout}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="topbar" role="banner">
          <button
            className="nav-toggle"
            onClick={() => setNavOpen(!navOpen)}
            aria-expanded={navOpen}
            aria-controls="sidebar"
            aria-label={navOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {navOpen ? '✕' : '☰'}
          </button>
          <div className="topbar-title">
            <span className="topbar-kicker">{topbarTitle}</span>
            <strong>{isDashboard ? 'wmconstruapp' : activeModule.title}</strong>
          </div>
          <div className="appearance-toolbar">
            {!isDashboard && (
              <span
                className={`status-chip ${remoteReady ? 'status-success' : 'status-neutral'}`}
                style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}
              >
                {remoteReady ? '☁ Nube conectada' : '◉ Modo local'}
              </span>
            )}
            <button
              type="button"
              className="theme-button appearance-button"
              onClick={() => window.dispatchEvent(new Event(APPEARANCE_OPEN_EVENT))}
              aria-label="Personalizar apariencia"
            >
              Apariencia
            </button>
          </div>
        </header>
        {navOpen && <div className="nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        <main className="app-content" role="main">
          <div className="app-container">
            {content}
            {footer}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
