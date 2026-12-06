import React, { useState, useEffect } from 'react'
import { Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Login from './Login'
import Logo from './Logo'
import NotificationCenter from './NotificationCenter'
import AppearancePanel from './AppearancePanel'
import App from '../App'
import { appModules } from '../routes/moduleCatalog'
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

  const handleLogout = async () => {
    await clearInternalSession()
    navigate('/')
  }

  if (!user) {
    return (
      <>
        <Login onLoginSuccess={() => navigate('/')} />
        <NotificationCenter />
        <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
      </>
    )
  }

  return (
    <div className="app-shell">
      <NotificationCenter />
      <nav className="primary-nav" aria-label="Navegación principal">
        <div className="nav-brand" aria-label="wmconstruapp">
          <Logo />
          <div><strong>wmconstruapp</strong><span>Gestión de proyectos</span></div>
        </div>
        <ul>
          {appModules.map((module) => (
            <li key={module.id}>
              <Link to={module.path} aria-current={location.pathname === module.path ? 'page' : undefined}>
                <span className="nav-label">{module.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button onClick={handleLogout} className="btn-logout" aria-label="Cerrar Sesión">Cerrar Sesión</button>
      </nav>
      <main className="app-content">
        <div className="appearance-toolbar">
          <button
            type="button"
            className="theme-button"
            aria-label={`Cambiar a modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
            onClick={() => setPalette(config.palette === 'light' ? 'steel' : 'light')}
            title={`Modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
          >
            {config.palette === 'light' ? 'Oscuro' : 'Claro'}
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
        <Routes>
          {appModules.map((module) => (
            <Route
              key={module.id}
              path={module.path}
              element={<App user={user} moduleId={module.id} />}
            />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
    </div>
  )
}