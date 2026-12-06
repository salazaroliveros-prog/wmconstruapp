import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { appModules } from './moduleCatalog'
import { useAllModuleRecords } from './useAllModuleRecords'
import { computeDashboardMetrics } from '../domain/metrics'
import { buildIntelligence } from '../ai'
import { STAGES, STAGE_ORDER } from '../domain/project'
import {
  currentPeriodLabel,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatRelative,
  initials,
} from '../lib/format'
import { pushNotification } from '../lib/notifications'
import DonutChart from '../components/charts/DonutChart'
import BarChart from '../components/charts/BarChart'
import CashFlowChart from '../components/charts/CashFlowChart'
import IntelligencePanel from '../components/IntelligencePanel'

interface DashboardProps {
  userId: string
  userLabel: string
}

const moduleLabels: Record<string, string> = Object.fromEntries(
  appModules.map((module) => [module.id, module.label]),
)

export default function Dashboard({ userId, userLabel }: DashboardProps) {
  const byModule = useAllModuleRecords(userId)
  const metrics = useMemo(() => computeDashboardMetrics(byModule, moduleLabels), [byModule])
  const intelligence = useMemo(() => buildIntelligence(byModule), [byModule])
  const period = currentPeriodLabel()
  const alertsNotified = useRef(false)

  useEffect(() => {
    if (alertsNotified.current) return
    if (metrics.overdueTasks > 0 || metrics.lowStockItems > 0) {
      alertsNotified.current = true
      const parts: string[] = []
      if (metrics.overdueTasks > 0) parts.push(`${metrics.overdueTasks} tarea(s) atrasada(s)`)
      if (metrics.lowStockItems > 0) parts.push(`${metrics.lowStockItems} artículo(s) bajo mínimo`)
      pushNotification({
        type: 'warning',
        title: 'Atención requerida',
        message: parts.join(' · '),
      })
    }
  }, [metrics.overdueTasks, metrics.lowStockItems])

  const executionRate = Math.round(metrics.executionRate)
  const progress = Math.round(metrics.avgProgress)
  const { portfolio, cashFlow } = intelligence
  const { summary, projects } = portfolio

  const stageData = STAGE_ORDER.map((stage) => ({
    label: STAGES[stage].label,
    value: projects.filter((project) => project.stage === stage).length,
    color: STAGES[stage].color,
  }))

  const topProjects = projects
    .slice(0, 5)
    .map((project) => ({ label: project.name, primary: project.budget, secondary: project.spent }))

  return (
    <main className="app-main">
      <section id="features" className="dashboard-grid" aria-label="Resumen ejecutivo">
        <article className="welcome-section dashboard-hero">
          <div className="hero-topline">
            <span className={`status-chip ${metrics.hasProjects ? 'status-success' : 'status-neutral'}`}>
              {metrics.hasProjects ? 'Operación activa' : 'Datos por integrar'}
            </span>
            <span className="hero-index">Panel general · {period}</span>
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
          <strong className="metric-value">{metrics.hasProjects ? formatNumber(metrics.activeProjects) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">
              {metrics.hasProjects ? `${metrics.headcount} personas en operación` : 'Sin proyectos conectados'}
            </span>
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-heading">
            <p>Presupuesto en ejecución</p>
            <span className="metric-icon" aria-hidden="true">$</span>
          </div>
          <strong className="metric-value">{metrics.hasBudget ? formatCurrency(metrics.totalBudget) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">
              {metrics.hasBudget ? `${formatPercent(executionRate)} ejecutado` : 'Sin presupuesto conectado'}
            </span>
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-heading">
            <p>Disponible</p>
            <span className="metric-icon" aria-hidden="true">◈</span>
          </div>
          <strong className="metric-value">{metrics.hasBudget ? formatCurrency(metrics.availableBudget) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">{metrics.hasBudget ? `${formatCurrency(metrics.executedBudget)} ejecutado` : 'Sin datos'}</span>
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-heading">
            <p>Flujo neto</p>
            <span className="metric-icon" aria-hidden="true">⇅</span>
          </div>
          <strong className="metric-value">{metrics.hasProjects ? formatCurrency(intelligence.advisor.net) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">{metrics.hasProjects ? `Ingresos ${formatCurrency(intelligence.advisor.income)}` : 'Sin movimientos'}</span>
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-heading">
            <p>Cotizaciones</p>
            <span className="metric-icon" aria-hidden="true">📝</span>
          </div>
          <strong className="metric-value">{metrics.hasProjects ? formatNumber(metrics.quotes.total) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">{metrics.hasProjects ? `${formatNumber(metrics.quotes.approved)} aprobadas` : 'Sin cotizaciones'}</span>
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-heading">
            <p>Tareas atrasadas</p>
            <span className="metric-icon" aria-hidden="true">⚠</span>
          </div>
          <strong className="metric-value">{metrics.hasProjects ? formatNumber(metrics.overdueTasks) : '—'}</strong>
          <div className="metric-footer">
            <span className="metric-trend">{metrics.hasProjects ? `${formatNumber(metrics.lowStockItems)} bajo mínimo` : 'Sin alertas'}</span>
          </div>
        </article>

        <article className="surface-card performance-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Rendimiento</p>
              <h2>Avance general</h2>
            </div>
            <span className="status-chip status-neutral">{period}</span>
          </div>
          <div className="chart-summary">
            <strong>{metrics.hasProjects ? formatPercent(progress) : '—'}</strong>
            <span>Avance promedio ponderado</span>
          </div>
          <div className="progress-track" role="img" aria-label={`Avance promedio ${progress}%`}>
            <span className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
          <p className="chart-note">
            {metrics.hasProjects
              ? `${formatNumber(metrics.activeProjects)} proyectos · ${formatCurrency(metrics.availableBudget)} disponible`
              : 'El avance aparecerá al conectar proyectos y cronogramas.'}
          </p>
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
            <div
              className={`donut ${metrics.hasBudget ? '' : 'donut-empty'}`}
              style={metrics.hasBudget ? ({ '--value': executionRate } as CSSProperties) : undefined}
              role="img"
              aria-label={metrics.hasBudget ? `${executionRate}% del presupuesto ejecutado` : 'Sin datos de presupuesto conectados'}
            >
              <div>
                <strong>{metrics.hasBudget ? formatPercent(executionRate) : '—'}</strong>
                <span>{metrics.hasBudget ? 'Ejecutado' : 'Sin datos'}</span>
              </div>
            </div>
            <div className="budget-legend">
              <div>
                <span className="legend-dot assigned" />
                <p>Ejecutado<strong>{metrics.hasBudget ? formatCurrency(metrics.executedBudget) : 'No disponible'}</strong></p>
              </div>
              <div>
                <span className="legend-dot available" />
                <p>Disponible<strong>{metrics.hasBudget ? formatCurrency(metrics.availableBudget) : 'No disponible'}</strong></p>
              </div>
            </div>
          </div>
        </article>

        <article className="surface-card pipeline-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Comercial</p>
              <h2>Embudo de cotizaciones</h2>
            </div>
            <span className="status-chip status-neutral">{formatNumber(metrics.quotes.total)} total</span>
          </div>
          <div className="pipeline-stats">
            <div><span>Aprobadas</span><strong>{formatNumber(metrics.quotes.approved)}</strong></div>
            <div><span>En trámite</span><strong>{formatNumber(metrics.quotes.pending)}</strong></div>
            <div><span>Monto total</span><strong>{formatCurrency(metrics.quotes.amount)}</strong></div>
          </div>
        </article>

        <article className="surface-card alerts-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Atención requerida</p>
              <h2>Alertas</h2>
            </div>
            <span className="status-chip status-neutral">Operaciones</span>
          </div>
          <ul className="alert-list">
            <li className={metrics.overdueTasks > 0 ? 'alert-warning' : 'alert-ok'}>
              <span>{metrics.overdueTasks > 0 ? '⚠' : '✓'}</span>
              <p>Tareas atrasadas<strong>{formatNumber(metrics.overdueTasks)}</strong></p>
            </li>
            <li className={metrics.lowStockItems > 0 ? 'alert-warning' : 'alert-ok'}>
              <span>{metrics.lowStockItems > 0 ? '⚠' : '✓'}</span>
              <p>Artículos bajo mínimo<strong>{formatNumber(metrics.lowStockItems)}</strong></p>
            </li>
          </ul>
        </article>

        <article className="surface-card dashboard-list">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Actividad</p>
              <h2>Últimos movimientos</h2>
            </div>
            <span className="status-chip status-neutral">{metrics.recentActivity.length ? 'Reciente' : 'En espera'}</span>
          </div>
          {metrics.recentActivity.length === 0 ? (
            <div className="dashboard-empty-note">
              <strong>Sin actividad reciente</strong>
              <p>Los avances de obra aparecerán aquí cuando se conecten proyectos.</p>
            </div>
          ) : (
            <ul className="activity-list">
              {metrics.recentActivity.map((item) => (
                <li key={item.id}>
                  <span className="activity-avatar" aria-hidden="true">{initials(item.title)}</span>
                  <div className="activity-copy">
                    <strong>{item.title}</strong>
                    <span>{item.moduleLabel} · {item.status}</span>
                  </div>
                  <time dateTime={item.updatedAt}>{formatRelative(item.updatedAt)}</time>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="charts-grid" aria-label="Gráficas del portafolio">
        <article className="surface-card chart-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Estado del portafolio</p>
              <h2>Etapas</h2>
            </div>
          </div>
          <div className="chart-donut-wrap">
            <DonutChart
              data={stageData}
              centerLabel="Proyectos"
              ariaLabel="Distribución de proyectos por etapa"
            />
            <ul className="chart-legend-list">
              {stageData.map((item) => (
                <li key={item.label}>
                  <i style={{ background: item.color }} />
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <article className="surface-card chart-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Control financiero</p>
              <h2>Presupuesto vs. ejecutado</h2>
            </div>
          </div>
          <BarChart data={topProjects} ariaLabel="Presupuesto versus ejecutado por proyecto" />
        </article>

        <article className="surface-card chart-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Liquidez</p>
              <h2>Flujo de efectivo</h2>
            </div>
          </div>
          <CashFlowChart data={cashFlow} />
        </article>
      </section>

      <section className="surface-card portfolio-card" aria-label="Portafolio de proyectos">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Portafolio</p>
            <h2>Proyectos</h2>
          </div>
          <span className="status-chip status-neutral">{summary.total} total</span>
        </div>
        {projects.length === 0 ? (
          <div className="dashboard-empty-note">
            <strong>Aún no hay proyectos</strong>
            <p>Registra proyectos en el módulo Proyectos para ver el portafolio y la inteligencia del sistema.</p>
          </div>
        ) : (
          <div className="portfolio-table-wrap">
            <table className="portfolio-table">
              <thead>
                <tr>
                  <th>Proyecto</th>
                  <th>Departamento</th>
                  <th>Etapa</th>
                  <th>Avance</th>
                  <th>Presupuesto</th>
                  <th>Ejecutado</th>
                  <th>Disponible</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id}>
                    <td>
                      <strong>{project.name}</strong>
                      {project.code && <small>{project.code}</small>}
                    </td>
                    <td>{project.department}</td>
                    <td>
                      <span className={`stage-badge ${project.stageMeta.className}`}>{project.stageMeta.label}</span>
                    </td>
                    <td>
                      <div className="portfolio-progress" style={{ '--value': project.progress } as CSSProperties}>
                        <span className="portfolio-progress-fill" style={{ width: `${project.progress}%` }} />
                        <em>{project.progress}%</em>
                      </div>
                    </td>
                    <td>{formatCurrency(project.budget)}</td>
                    <td>{formatCurrency(project.spent)}</td>
                    <td>{formatCurrency(project.available)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <IntelligencePanel intelligence={intelligence} />

      <p className="dashboard-user-note">Sesión de {userLabel}</p>
    </main>
  )
}