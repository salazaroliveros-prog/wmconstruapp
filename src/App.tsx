import React, { useState, useRef, useEffect } from 'react'
import type { InternalUser } from './auth/internalAuth'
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
}

const App: React.FC<AppProps> = ({ user, moduleId = 'dashboard' }) => {
  const activeModule = appModules.find((module) => module.id === moduleId) ?? appModules[0]
  const period = currentPeriodLabel()
  const userLabel = user?.email || `UID: ${user?.uid ?? 'No autenticado'}`
  const remoteReady = isFirebaseConfigured()
  const [navOpen, setNavOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)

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

  if (moduleId !== 'dashboard') {
    return (
      <div className="app-shell">
        <aside className="sidebar" role="navigation" aria-label="Navegación principal">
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
            <button className="btn-logout" onClick={() => window.location.href = '/auth/logout'}>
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
              <span className="topbar-kicker">Módulo</span>
              <strong>{activeModule.title}</strong>
            </div>
            <div className="appearance-toolbar">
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
              <ModuleView module={activeModule} userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
              <footer id="contact" className="app-footer">
                <p>wmconstruapp | Gestión de proyectos de construcción</p>
                <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
              </footer>
            </div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" id="sidebar" role="navigation" aria-label="Navegación principal">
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
                >
                  <span aria-hidden="true" />
                  {module.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <button className="btn-logout" onClick={() => window.location.href = '/auth/logout'}>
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
            <span className="topbar-kicker">Espacio de operaciones</span>
            <strong>wmconstruapp</strong>
          </div>
          <div className="appearance-toolbar">
            <span
              className={`status-chip ${remoteReady ? 'status-success' : 'status-neutral'}`}
              style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}
            >
              {remoteReady ? '☁ Nube conectada' : '◉ Modo local'}
            </span>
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
            <Dashboard userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
            <footer id="contact" className="app-footer">
              <p>
                {user ? `Usuario: ${user.email || 'UID: ' + user.uid}` : 'No autenticado'}
                {' '}| React + Vite | {period}
              </p>
              <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  )
}

export default App