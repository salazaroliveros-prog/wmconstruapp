import React, { useState, useEffect } from 'react'
import { Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Login from './Login'
import Logo from './Logo'
import NotificationCenter from './NotificationCenter'
import App from '../App'
import { appModules } from '../routes/moduleCatalog'
import {
  clearInternalSession,
  getInternalSession,
  onInternalSessionChange,
  type InternalUser,
} from '../auth/internalAuth'

export default function AppNavigator() {
  const [user, setUser] = useState<InternalUser | null>(() => getInternalSession())
  const location = useLocation()
  const navigate = useNavigate()
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem('theme')
    return stored === 'dark' ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    const unsubscribe = onInternalSessionChange(setUser)
    return () => unsubscribe()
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
        <button
          type="button"
          className="theme-button"
          aria-label={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
          onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
          title={`Modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
        >
          {theme === 'light' ? 'Oscuro' : 'Claro'}
        </button>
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
    </div>
  )
}