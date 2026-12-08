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

  // Cierra el cajón móvil al navegar.
  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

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

  return (
    <div className={`app-shell ${navOpen ? 'nav-open' : ''}`}>
      <NotificationCenter />

      <aside className="sidebar" aria-label="Barra lateral">
        <div className="nav-brand" aria-label="wmconstruapp">
          <Logo />
          <div>
            <strong>wmconstruapp</strong>
            <span>Gestión de proyectos</span>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Navegación principal">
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
          <button onClick={handleLogout} className="btn-logout" aria-label="Cerrar Sesión">Cerrar Sesión</button>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="topbar">
          <button
            type="button"
            className="nav-toggle"
            aria-label="Abrir menú de navegación"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((open) => !open)}
          >
            ☰
          </button>
          <div className="topbar-title">
            <span className="topbar-kicker">Espacio de operaciones</span>
            <strong>{activeModule.label}</strong>
          </div>
          <div className="appearance-toolbar">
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
              aria-label="Personalización Visual y Cristal"
              onClick={() => setAppearanceOpen(true)}
              title="Personalización Visual y Cristal"
            >
              🎨 Apariencia
            </button>
          </div>
        </header>

        <main className="app-content">
          <Routes>
            {appModules.map((module) => (
                <Route
                  key={module.id}
                  path={module.path}
                  element={<ModuleView module={module} userId={user.uid} userLabel={user.email} />}
                />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {navOpen && (
        <button
          type="button"
          className="nav-overlay"
          aria-label="Cerrar menú de navegación"
          onClick={() => setNavOpen(false)}
        />
      )}

      <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
    </div>
  )
}