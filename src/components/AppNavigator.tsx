import React, { useState, useEffect, useRef } from 'react'
import { Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Login from './Login'
import Logo from './Logo'
import NotificationCenter from './NotificationCenter'
import AppearancePanel from './AppearancePanel'
import ModuleView from '../routes/ModuleView'
import Dashboard from '../routes/Dashboard'
import { appModules } from '../routes/moduleCatalog'
import { currentPeriodLabel } from '../lib/format'
import { isFirebaseConfigured } from '../firebase'
import {
  clearInternalSession,
  getInternalSession,
  onInternalSessionChange,
  type InternalUser,
} from '../auth/internalAuth'
import { useTheme } from '../theme/ThemeContext'
import { APPEARANCE_OPEN_EVENT } from '../lib/events'

export default function AppNavigator() {
  const [user, setUser] = useState<InternalUser | null>(() => getInternalSession())
  const location = useLocation()
  const navigate = useNavigate()
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const { config, setPalette } = useTheme()

  useEffect(() => {
    const unsubscribe = onInternalSessionChange(setUser)
    return () => unsubscribe()
  }, [])
  useEffect(() => {
    const open = () => setAppearanceOpen(true)
    window.addEventListener(APPEARANCE_OPEN_EVENT, open)
    return () => window.removeEventListener(APPEARANCE_OPEN_EVENT, open)
  }, [])

  useEffect(() => {
    document.getElementById(user ? 'route-heading' : 'login-heading')?.focus()
  }, [location.pathname, user])

  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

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

  const handleLogout = async () => {
    await clearInternalSession()
    navigate('/')
  }

  const remoteReady = isFirebaseConfigured()
  const period = currentPeriodLabel()
  const userLabel = user?.email || `UID: ${user?.uid ?? 'No autenticado'}`

  if (!user) {
    return (
      <>
        <Login onLoginSuccess={() => navigate('/')} />
        <NotificationCenter />
        <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
      </>
    )
  }

  const activeModule = appModules.find((module) => module.path === location.pathname) ?? appModules[0]
  const isDashboard = activeModule.id === 'dashboard'

  const renderSidebar = () => (
    <aside className="sidebar" ref={sidebarRef} id="sidebar" role="navigation" aria-label="Navegación principal">
      <div className="nav-brand">
        <Logo className="nav-logo" />
        <div>
          <strong>wmconstruapp</strong>
          <span>Gestión de obra</span>
        </div>
      </div>
      <nav className="primary-nav" aria-label="Módulos">
        <ul>
          {appModules.map((module) => (
            <li key={module.id}>
              <Link
                to={module.path}
                aria-current={location.pathname === module.path ? 'page' : undefined}
              >
                <span className="nav-label">{module.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <button onClick={handleLogout} className="btn-logout" aria-label="Cerrar Sesión">
          Cerrar sesión
        </button>
      </div>
    </aside>
  )

  const renderTopbar = () => (
    <header className="topbar" role="banner">
      <button
        className="nav-toggle"
        onClick={() => setNavOpen((open) => !open)}
        aria-expanded={navOpen}
        aria-controls="sidebar"
        aria-label={navOpen ? 'Cerrar menú' : 'Abrir menú'}
      >
        {navOpen ? '✕' : '☰'}
      </button>
      <div className="topbar-title">
        <span className="topbar-kicker">{isDashboard ? 'Espacio de operaciones' : 'Módulo'}</span>
        <strong>{activeModule.label}</strong>
      </div>
      <div className="appearance-toolbar">
        <span
          className={`status-chip ${remoteReady ? 'status-success' : 'status-neutral'}`}
        >
          {remoteReady ? '☁ Nube conectada' : '◉ Modo local'}
        </span>
        <button
          type="button"
          className="theme-button"
          aria-label={`Cambiar a modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
          onClick={() => setPalette(config.palette === 'light' ? 'steel' : 'light')}
          title={`Modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
        >
          {config.palette === 'light' ? '🌙 Oscuro' : '☀️ Claro'}
        </button>
        <button
          type="button"
          className="appearance-button"
          aria-label="Personalizar apariencia"
          onClick={() => setAppearanceOpen(true)}
        >
          Apariencia
        </button>
      </div>
    </header>
  )

  const renderMainContent = () => {
    if (isDashboard) {
      return (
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
      )
    }

    return (
      <main className="app-content" role="main">
        <div className="app-container">
          <ModuleView module={activeModule} userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
          <footer id="contact" className="app-footer">
            <p>wmconstruapp | Gestión de proyectos de construcción</p>
            <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
          </footer>
        </div>
      </main>
    )
  }

  return (
    <div className={`app-shell ${navOpen ? 'nav-open' : ''}`}>
      <NotificationCenter />
      {renderSidebar()}
      <div className="app-main-wrap">
        {renderTopbar()}
        {navOpen && <div className="nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        {renderMainContent()}
      </div>
      <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
    </div>
  )
}