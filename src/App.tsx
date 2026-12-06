import React from 'react'
import type { InternalUser } from './auth/internalAuth'
import { appModules } from './routes/moduleCatalog'
import ModuleView from './routes/ModuleView'
import Logo from './components/Logo'
import './App.css'

// Main application component with internal local session and responsive design
// Works on mobiles, tablets, laptops and all screen sizes/orientations

interface AppProps {
  user: InternalUser | null
  moduleId?: string
}

const App: React.FC<AppProps> = ({ user, moduleId = 'dashboard' }) => {
  const activeModule = appModules.find((module) => module.id === moduleId) ?? appModules[0]
  const currentPeriod = new Intl.DateTimeFormat('es-GT', {
    month: 'long',
    year: 'numeric',
  }).format(new Date())
  if (moduleId !== 'dashboard') {
    return (
      <div className="app-container">
        <ModuleView
          module={activeModule}
          userId={user?.uid ?? 'anonymous'}
          userLabel={user?.email || `UID: ${user?.uid ?? 'No autenticado'}`}
        />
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
          <strong>{currentPeriod}</strong>
        </div>
      </header>

      <main className="app-main">
        <section id="features" className="dashboard-grid" aria-label="Resumen del proyecto">
          <article className="welcome-section dashboard-hero">
            <div className="hero-topline">
              <span className="status-chip status-neutral">Datos por integrar</span>
              <span className="hero-index">Panel general</span>
            </div>
            <div className="hero-copy">
              <p className="eyebrow">Resumen ejecutivo</p>
              <h2>Bienvenido a wmconstruapp</h2>
              <p>Tu herramienta integral para la gestión de proyectos de construcción.</p>
            </div>
            <div className="cta-buttons">
              <a href="#features" className="btn-primary">Explorar Características</a>
              <a href="#contact" className="btn-secondary">Contacto</a>
            </div>
          </article>

          <article className="metric-card metric-card-primary">
            <div className="metric-heading">
              <p>Proyectos activos</p>
              <span className="metric-icon" aria-hidden="true">↗</span>
            </div>
            <strong className="metric-value">—</strong>
            <div className="metric-footer">
              <span className="metric-trend">Sin proyectos conectados</span>
            </div>
          </article>

          <article className="metric-card">
            <div className="metric-heading">
              <p>Presupuesto en ejecución</p>
              <span className="metric-icon" aria-hidden="true">$</span>
            </div>
            <strong className="metric-value">—</strong>
            <div className="metric-footer">
              <span className="metric-trend">Sin presupuesto conectado</span>
            </div>
          </article>

          <article className="surface-card performance-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Rendimiento mensual</p>
                <h2>Avance general</h2>
              </div>
              <span className="status-chip status-neutral">Periodo actual</span>
            </div>
            <div className="chart-summary">
              <strong>—</strong>
              <span>Avance promedio</span>
            </div>
            <div className="chart-empty" role="status">
              El avance aparecerá al conectar proyectos y cronogramas.
            </div>
          </article>

          <article className="surface-card budget-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Control financiero</p>
                <h2>Distribución</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Más opciones">•••</button>
            </div>
            <div className="budget-layout">
              <div className="donut donut-empty" role="img" aria-label="Sin datos de presupuesto conectados">
                <div><strong>—</strong><span>Sin datos</span></div>
              </div>
              <div className="budget-legend">
                <div><span className="legend-dot assigned" /><p>Asignado<strong>No disponible</strong></p></div>
                <div><span className="legend-dot available" /><p>Disponible<strong>No disponible</strong></p></div>
              </div>
            </div>
          </article>

          <article className="surface-card dashboard-list">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Actividad</p>
                <h2>Avance reciente</h2>
              </div>
              <span className="status-chip status-neutral">En espera</span>
            </div>
            <div className="dashboard-empty-note">
              <strong>Sin actividad reciente</strong>
              <p>Los avances de obra aparecerán aquí cuando se conecten proyectos.</p>
            </div>
          </article>
        </section>
      </main>

      <footer id="contact" className="app-footer">
        <p>
          {user ? `Usuario: ${user.email || 'UID: ' + user.uid}` : 'No autenticado'}
          {' '}| React + Vite | {currentPeriod}
        </p>
        <p>¿Necesitas acceso? Contacta al administrador del proyecto.</p>
      </footer>
    </div>
  )
}

export default App
