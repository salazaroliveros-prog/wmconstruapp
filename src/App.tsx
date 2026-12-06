import React from 'react'
import type { InternalUser } from './auth/internalAuth'
import { appModules } from './routes/moduleCatalog'
import ModuleView from './routes/ModuleView'
import Dashboard from './routes/Dashboard'
import Logo from './components/Logo'
import { currentPeriodLabel } from './lib/format'
import { isFirebaseConfigured } from './firebase'
import './App.css'

// Componente principal: sesión local interna, diseño responsive y dashboard
// con métricas de negocio consolidadas a partir de los módulos del usuario.

interface AppProps {
  user: InternalUser | null
  moduleId?: string
}

const App: React.FC<AppProps> = ({ user, moduleId = 'dashboard' }) => {
  const activeModule = appModules.find((module) => module.id === moduleId) ?? appModules[0]
  const period = currentPeriodLabel()
  const userLabel = user?.email || `UID: ${user?.uid ?? 'No autenticado'}`
  const remoteReady = isFirebaseConfigured()

  if (moduleId !== 'dashboard') {
    return (
      <div className="app-container">
        <ModuleView module={activeModule} userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />
        <footer id="contact" className="app-footer">
          <p>wmconstruapp | Gestión de proyectos de construcción</p>
          <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
        </footer>
      </div>
    )
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-brand">
          <Logo className="header-logo" />
          <div>
            <p className="header-kicker">Espacio de operaciones</p>
            <h1 id="route-heading" tabIndex={-1}>wmconstruapp</h1>
            <p>Construction &amp; Project Management</p>
          </div>
        </div>
        <div className="header-period" aria-label="Periodo actual">
          <span>Periodo actual</span>
          <strong>{period}</strong>
        </div>
        <span className={`status-chip header-conn ${remoteReady ? 'status-success' : 'status-neutral'}`}>
          {remoteReady ? '☁ Nube conectada' : '◉ Modo local'}
        </span>
      </header>

      <Dashboard userId={user?.uid ?? 'anonymous'} userLabel={userLabel} />

      <footer id="contact" className="app-footer">
        <p>
          {user ? `Usuario: ${user.email || 'UID: ' + user.uid}` : 'No autenticado'}
          {' '}| React + Vite | {period}
        </p>
        <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
      </footer>
    </div>
  )
}

export default App