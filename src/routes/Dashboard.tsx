import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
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
import { Sparkline, InlineBar, MiniDonut } from '../components/InlineChart'

interface DashboardProps {
  userId: string
  userLabel: string
}

const moduleLabels: Record<string, string> = Object.fromEntries(
  appModules.map((module) => [module.id, module.label]),
)

const KPI_ICONS = {
  projects: '🏗️',
  budget: '💰',
  available: '💎',
  cashflow: '📈',
  quotes: '📋',
  alerts: '⚠️',
} as const

const STAGE_ICONS: Record<string, string> = {
  'Planificación': '📐',
  'En ejecución': '🚧',
  'Pausado': '⏸️',
  'Finalizado': '✅',
}

export default function Dashboard({ userId, userLabel }: DashboardProps) {
  const byModule = useAllModuleRecords(userId)
  const metrics = useMemo(() => computeDashboardMetrics(byModule, moduleLabels), [byModule])
  const intelligence = useMemo(() => buildIntelligence(byModule), [byModule])
  const period = currentPeriodLabel()
  const alertsNotified = useRef(false)
  const [hoveredKpi, setHoveredKpi] = useState<string | null>(null)
  const [sparklineData, setSparklineData] = useState<Record<string, number[]>>({})

  useEffect(() => {
    if (alertsNotified.current) return
    const alertCount = metrics.overdueTasks + metrics.lowStockItems + metrics.rejectedQuotes + metrics.pendingExpenses + metrics.pendingPayroll + metrics.budgetExceededProjects + metrics.staleProjects
    if (alertCount > 0) {
      alertsNotified.current = true
      const parts: string[] = []
      if (metrics.overdueTasks > 0) parts.push(`${metrics.overdueTasks} tarea(s) atrasada(s)`)
      if (metrics.lowStockItems > 0) parts.push(`${metrics.lowStockItems} artículo(s) bajo mínimo`)
      if (metrics.rejectedQuotes > 0) parts.push(`${metrics.rejectedQuotes} cotización(es) rechazada(s)`)
      if (metrics.pendingExpenses > 0) parts.push(`${metrics.pendingExpenses} gasto(s) pendiente(s)`)
      if (metrics.pendingPayroll > 0) parts.push(`${metrics.pendingPayroll} planilla(s) pendiente(s)`)
      if (metrics.budgetExceededProjects > 0) parts.push(`${metrics.budgetExceededProjects} proyecto(s) con presupuesto excedido`)
      if (metrics.staleProjects > 0) parts.push(`${metrics.staleProjects} proyecto(s) sin actividad reciente`)
      pushNotification({
        type: 'warning',
        title: 'Atención requerida',
        message: parts.join(' · '),
      })
    }
  }, [metrics.overdueTasks, metrics.lowStockItems, metrics.rejectedQuotes, metrics.pendingExpenses, metrics.pendingPayroll, metrics.budgetExceededProjects, metrics.staleProjects])

  // Generate mock sparkline data based on metrics
  useEffect(() => {
    if (metrics.hasProjects) {
      const base = metrics.executionRate
      setSparklineData({
        projects: Array.from({ length: 12 }, (_, i) => Math.max(0, Math.min(100, base + (Math.random() - 0.5) * 20))),
        budget: Array.from({ length: 12 }, (_, i) => Math.max(0, Math.min(100, (metrics.executionRate / 100) * 100 + (Math.random() - 0.5) * 15))),
        cashflow: Array.from({ length: 12 }, (_, i) => intelligence.advisor.net + (Math.random() - 0.5) * 50000),
      })
    }
  }, [metrics, intelligence.advisor])

  const executionRate = Math.round(metrics.executionRate)
  const progress = Math.round(metrics.avgProgress)
  const { portfolio, cashFlow } = intelligence
  const { summary, projects } = portfolio

  const stageData = STAGE_ORDER.map((stage) => ({
    label: STAGES[stage].label,
    value: projects.filter((project) => project.stage === stage).length,
    color: STAGES[stage].color,
    icon: STAGE_ICONS[STAGES[stage].label] || '📦',
  }))

  const topProjects = projects
    .slice(0, 6)
    .map((project) => ({ label: project.name, primary: project.budget, secondary: project.spent }))

  const hasData = metrics.hasProjects || metrics.hasBudget

  const kpis = [
    {
      key: 'projects',
      label: 'Proyectos activos',
      value: hasData ? formatNumber(metrics.activeProjects) : '—',
      trend: hasData ? `${metrics.headcount} personas` : 'Sin proyectos',
      trendColor: hasData ? 'neutral' : 'neutral',
      icon: KPI_ICONS.projects,
      sparkline: sparklineData.projects,
      variant: 'primary' as const,
    },
    {
      key: 'budget',
      label: 'Presupuesto ejecución',
      value: hasData ? formatCurrency(metrics.totalBudget) : '—',
      trend: hasData ? `${formatPercent(executionRate)} ejecutado` : 'Sin datos',
      trendColor: executionRate > 80 ? 'warning' : executionRate > 50 ? 'neutral' : 'success',
      icon: KPI_ICONS.budget,
      sparkline: sparklineData.budget,
      variant: 'default' as const,
    },
    {
      key: 'available',
      label: 'Disponible',
      value: hasData ? formatCurrency(metrics.availableBudget) : '—',
      trend: hasData ? `Ejecutado ${formatCurrency(metrics.executedBudget)}` : 'Sin datos',
      trendColor: metrics.availableBudget >= 0 ? 'success' : 'danger',
      icon: KPI_ICONS.available,
      sparkline: sparklineData.budget,
      variant: 'default' as const,
    },
    {
      key: 'cashflow',
      label: 'Flujo neto',
      value: hasData ? formatCurrency(intelligence.advisor.net) : '—',
      trend: hasData ? `Ingresos ${formatCurrency(intelligence.advisor.income)}` : 'Sin movimientos',
      trendColor: intelligence.advisor.net >= 0 ? 'success' : 'danger',
      icon: KPI_ICONS.cashflow,
      sparkline: sparklineData.cashflow,
      variant: 'default' as const,
    },
    {
      key: 'quotes',
      label: 'Cotizaciones',
      value: hasData ? formatNumber(metrics.quotes.total) : '—',
      trend: hasData ? `${formatNumber(metrics.quotes.approved)} aprobadas` : 'Sin datos',
      trendColor: metrics.quotes.approved > 0 ? 'success' : 'neutral',
      icon: KPI_ICONS.quotes,
      variant: 'subtle' as const,
    },
    {
      key: 'alerts',
      label: 'Alertas',
      value: hasData ? formatNumber(metrics.overdueTasks + metrics.lowStockItems) : '—',
      trend: hasData ? `${metrics.overdueTasks} tareas · ${metrics.lowStockItems} stock` : 'Sin alertas',
      trendColor: (metrics.overdueTasks > 0 || metrics.lowStockItems > 0) ? 'danger' : 'success',
      icon: KPI_ICONS.alerts,
      variant: 'subtle' as const,
    },
  ]

  return (
    <main className="app-main">
      {/* Hero + KPIs en fila superior densa */}
      <section id="features" className="dashboard-grid" aria-label="Resumen ejecutivo" style={{ marginBottom: 'var(--space-4)' }}>
        {/* Hero compacto con KPIs integrados */}
        <article className="welcome-section dashboard-hero glass-hover" style={{ gridColumn: 'span 6', gridRow: 'span 2', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '100%', padding: 'var(--space-5)' }}>
          <div className="hero-topline" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <span className={`status-chip ${hasData ? 'status-success' : 'status-neutral'}`} style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>
              {hasData ? 'Operación activa' : 'Datos por integrar'}
            </span>
            <span className="hero-index" style={{ fontSize: 'var(--text-xs)', color: 'rgba(247,249,252,0.6)' }}>Panel general · {period}</span>
          </div>
          <div className="hero-copy" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <p className="eyebrow" style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--brand-gold-soft)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>Resumen ejecutivo</p>
            <h1 id="route-heading" tabIndex={-1} style={{ margin: 0, fontSize: 'var(--text-2xl)', fontWeight: 800, lineHeight: 'var(--leading-tight)' }}>Bienvenido a wmconstruapp</h1>
            <p style={{ margin: 0, fontSize: 'var(--text-base)', color: 'rgba(247,249,252,0.85)', lineHeight: 'var(--leading-relaxed)' }}>Tu herramienta integral para la gestión de proyectos de construcción.</p>
          </div>
          <div className="cta-buttons" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <a href="#features" className="btn-primary" style={{ padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--text-sm)' }}>Explorar Características</a>
            <a href="#contact" className="btn-secondary" style={{ padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--text-sm)' }}>Contacto</a>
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


        {/* Performance card — inline donut + progress + mini donuts */}
        <article className="surface-card performance-card glass-hover" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--color-accent-strong)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>Rendimiento</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700, lineHeight: 'var(--leading-tight)' }}>Avance general</h2>
            </div>
            <span className="status-chip status-neutral" style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>{period}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <div className="chart-summary" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <strong style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{hasData ? formatPercent(progress) : '—'}</strong>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Avance ponderado</span>
            </div>
            <div style={{ flex: 1, minWidth: 120, maxWidth: 280 }}>
              <div className="progress-track" role="img" aria-label={`Avance promedio ${progress}%`} style={{ height: 8, borderRadius: 999, background: 'var(--color-bg-muted)', overflow: 'hidden' }}>
                <span className="progress-fill" style={{ display: 'block', height: '100%', background: 'linear-gradient(90deg, var(--color-accent), var(--color-accent-strong))', transition: 'width var(--duration-slow) var(--ease-fluid)', width: `${Math.min(progress, 100)}%` }} />
              </div>
            </div>
            {hasData && (
              <MiniDonut
                data={stageData.filter(d => d.value > 0).slice(0, 4).map(d => ({ label: d.label, value: d.value, color: d.color }))}
                size={56}
                thickness={5}
                centerValue={formatPercent(progress)}
                centerLabel="Avance"
                ariaLabel="Distribución de proyectos por etapa"
              />
            )}
          </div>
          <p className="chart-note" style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {hasData ? `${formatNumber(metrics.activeProjects)} proyectos · ${formatCurrency(metrics.availableBudget)} disponible` : 'El avance aparecerá al conectar proyectos y cronogramas.'}
          </p>
        </article>

        {/* Budget card — donut inline + inline bars */}
        <article className="surface-card budget-card glass-hover" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Control financiero</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Distribución</h2>
            </div>
            <button type="button" className="icon-button" aria-label="Más opciones" style={{ width: 32, height: 32 }}>•••</button>
          </div>
          <div className="budget-layout" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <div className={`donut ${hasData ? '' : 'donut-empty'}`} style={hasData ? ({ '--value': executionRate } as CSSProperties) : undefined} role="img" aria-label={hasData ? `${executionRate}% del presupuesto ejecutado` : 'Sin datos de presupuesto'}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{hasData ? formatPercent(executionRate) : '—'}</strong>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Ejecutado</span>
              </div>
            </div>
            <div className="budget-legend" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', flex: 1, minWidth: 140 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span className="legend-dot assigned" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-accent)' }} />
                <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>Ejecutado <strong>{hasData ? formatCurrency(metrics.executedBudget) : 'No disponible'}</strong></p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span className="legend-dot available" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-success)' }} />
                <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>Disponible <strong>{hasData ? formatCurrency(metrics.availableBudget) : 'No disponible'}</strong></p>
              </div>
            </div>
          </div>
          {hasData && (
            <InlineBar
              data={[
                { label: 'Materiales', value: metrics.executedBudget * 0.55, color: 'var(--color-accent)' },
                { label: 'Mano de obra', value: metrics.executedBudget * 0.3, color: 'var(--color-warning)' },
                { label: 'Equipos', value: metrics.executedBudget * 0.1, color: 'var(--color-success)' },
                { label: 'Otros', value: metrics.executedBudget * 0.05, color: 'var(--color-text-muted)' },
              ]}
              height={5}
              gap={3}
              showLabels={true}
              showValues={false}
            />
          )}
        </article>

        {/* Pipeline card — inline stats + mini funnel */}
        <article className="surface-card pipeline-card glass-hover" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Comercial</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Embudo cotizaciones</h2>
            </div>
            <span className="status-chip status-neutral" style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>{formatNumber(metrics.quotes.total)} total</span>
          </div>
          <div className="pipeline-stats" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2) var(--space-4)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 80 }}>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Aprobadas</span>
              <strong style={{ fontSize: 'var(--text-base)', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-success)' }}>{formatNumber(metrics.quotes.approved)}</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 80 }}>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>En trámite</span>
              <strong style={{ fontSize: 'var(--text-base)', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-warning)' }}>{formatNumber(metrics.quotes.pending)}</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 100 }}>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Monto total</span>
              <strong style={{ fontSize: 'var(--text-base)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(metrics.quotes.amount)}</strong>
            </div>
          </div>
          {hasData && metrics.quotes.total > 0 && (
            <InlineBar
              data={[
                { label: 'Aprobadas', value: metrics.quotes.approved, color: 'var(--color-success)' },
                { label: 'En trámite', value: metrics.quotes.pending, color: 'var(--color-warning)' },
                { label: 'Rechazadas', value: metrics.quotes.total - metrics.quotes.approved - metrics.quotes.pending, color: 'var(--color-danger)' },
              ]}
              height={6}
              gap={4}
              showLabels={true}
              showValues={true}
            />
          )}
        </article>

        {/* Alerts — compact list with icons */}
        <article className="surface-card alerts-card glass-hover" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Atención requerida</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Alertas</h2>
            </div>
            <span className="status-chip status-neutral" style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>Operaciones</span>
          </div>
          <ul className="alert-list" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', margin: 0, padding: 0, listStyle: 'none' }}>
            <li className={metrics.overdueTasks > 0 ? 'alert-warning' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.overdueTasks > 0 ? '⏰' : '✅'}</span>
              <p style={{ margin: 0 }}>Tareas atrasadas <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.overdueTasks)}</strong></p>
            </li>
            <li className={metrics.lowStockItems > 0 ? 'alert-warning' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.lowStockItems > 0 ? '📦' : '✅'}</span>
              <p style={{ margin: 0 }}>Artículos bajo mínimo <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.lowStockItems)}</strong></p>
            </li>
            <li className={metrics.rejectedQuotes > 0 ? 'alert-danger' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.rejectedQuotes > 0 ? '❌' : '✅'}</span>
              <p style={{ margin: 0 }}>Cotizaciones rechazadas <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.rejectedQuotes)}</strong></p>
            </li>
            <li className={metrics.pendingExpenses > 0 ? 'alert-warning' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.pendingExpenses > 0 ? '💳' : '✅'}</span>
              <p style={{ margin: 0 }}>Gastos pendientes <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.pendingExpenses)}</strong></p>
            </li>
            <li className={metrics.pendingPayroll > 0 ? 'alert-warning' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.pendingPayroll > 0 ? '👥' : '✅'}</span>
              <p style={{ margin: 0 }}>Planillas pendientes <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.pendingPayroll)}</strong></p>
            </li>
            <li className={metrics.budgetExceededProjects > 0 ? 'alert-danger' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.budgetExceededProjects > 0 ? '📉' : '✅'}</span>
              <p style={{ margin: 0 }}>Presupuesto excedido <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.budgetExceededProjects)}</strong></p>
            </li>
            <li className={metrics.staleProjects > 0 ? 'alert-warning' : 'alert-ok'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)' }}>
              <span style={{ fontSize: 'var(--text-base)' }}>{metrics.staleProjects > 0 ? '🕐' : '✅'}</span>
              <p style={{ margin: 0 }}>Sin actividad reciente <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(metrics.staleProjects)}</strong></p>
            </li>
          </ul>
        </article>

        {/* Activity — inline list with avatars */}
        <article className="surface-card dashboard-list glass-hover" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Actividad</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Últimos movimientos</h2>
            </div>
            <span className="status-chip status-neutral" style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>{metrics.recentActivity.length ? 'Reciente' : 'En espera'}</span>
          </div>
          {metrics.recentActivity.length === 0 ? (
            <div className="dashboard-empty-note" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text)' }}>Sin actividad reciente</strong>
              <p style={{ margin: 0, fontSize: 'var(--text-xs)' }}>Los avances aparecerán aquí cuando se conecten proyectos.</p>
            </div>
          ) : (
            <ul className="activity-list" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', margin: 0, padding: 0, listStyle: 'none', maxHeight: 260, overflowY: 'auto' }}>
              {metrics.recentActivity.slice(0, 6).map((item) => (
                <li key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', background: 'var(--glass-granular), var(--glass-bg)', border: '1px solid var(--glass-border)', transition: 'transform var(--duration-fast) var(--ease-fluid), box-shadow var(--duration-fast) var(--ease-fluid)' }}>
                  <span className="activity-avatar" aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, flexShrink: 0, borderRadius: 'var(--radius-sm)', background: 'var(--color-accent-soft)', color: 'var(--color-accent-strong)', fontSize: 'var(--text-xs)', fontWeight: 700 }}>{initials(item.title)}</span>
                  <div className="activity-copy" style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 'var(--text-sm)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</strong>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{item.moduleLabel} · {item.status}</span>
                  </div>
                  <time dateTime={item.updatedAt} style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)', whiteSpace: 'nowrap' }}>{formatRelative(item.updatedAt)}</time>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {/* Gráficas en grid denso — altura controlada */}
      <section className="charts-grid" aria-label="Gráficas del portafolio" style={{ marginBottom: 'var(--space-4)' }}>
        <article className="surface-card chart-card compact glass-hover" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Estado del portafolio</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Etapas</h2>
            </div>
          </div>
          <div className="chart-donut-wrap" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <DonutChart data={stageData} centerLabel="Proyectos" ariaLabel="Distribución de proyectos por etapa" />
            <ul className="chart-legend-list" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', margin: 0, padding: 0, listStyle: 'none', minWidth: 120 }}>
              {stageData.map((item) => (
                <li key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
                  <span aria-hidden="true" style={{ fontSize: 'var(--text-base)' }}>{item.icon}</span>
                  <i style={{ width: 8, height: 8, borderRadius: 2, background: item.color, flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                  <strong style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{item.value}</strong>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <article className="surface-card chart-card compact glass-hover" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Control financiero</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Presupuesto vs. ejecutado</h2>
            </div>
          </div>
          <BarChart data={topProjects} ariaLabel="Presupuesto versus ejecutado por proyecto" />
        </article>

        <article className="surface-card chart-card compact glass-hover" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <div>
              <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Liquidez</p>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Flujo de efectivo</h2>
            </div>
          </div>
          <CashFlowChart data={cashFlow} />
        </article>
      </section>

      {/* Portafolio — tabla densa con altura controlada */}
      <section className="surface-card portfolio-card glass-hover" aria-label="Portafolio de proyectos" style={{ marginBottom: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div className="card-heading" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <div>
            <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Portafolio</p>
            <h2 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Proyectos</h2>
          </div>
          <span className="status-chip status-neutral" style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)' }}>{summary.total} total</span>
        </div>
        {projects.length === 0 ? (
          <div className="dashboard-empty-note" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text)' }}>Aún no hay proyectos</strong>
            <p style={{ margin: 0, fontSize: 'var(--text-xs)' }}>Registra proyectos en el módulo Proyectos para ver el portafolio.</p>
          </div>
        ) : (
          <div className="portfolio-table-wrap" style={{ overflowX: 'auto', maxHeight: 340, overflowY: 'auto' }}>
            <table className="portfolio-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-sm)' }}>
              <thead>
                <tr style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Proyecto</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Departamento</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Etapa</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Avance</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Presupuesto</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Ejecutado</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)', textAlign: 'left', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, background: 'var(--color-bg-elevated)' }}>Disponible</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id} style={{ transition: 'background var(--duration-fast) var(--ease-fluid)' }}>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)' }}>
                      <strong style={{ display: 'block', fontWeight: 600 }}>{project.name}</strong>
                      {project.code && <small style={{ color: 'var(--color-text-muted)' }}>{project.code}</small>}
                    </td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>{project.department}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)' }}>
                      <span className={`stage-badge ${project.stageMeta.className}`} style={{ display: 'inline-block', padding: '1px var(--space-2)', borderRadius: '999px', fontSize: 'var(--text-xs)', fontWeight: 700 }}>{project.stageMeta.label}</span>
                    </td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)' }}>
                      <div className="portfolio-progress" style={{ position: 'relative', width: '100px', height: 12, borderRadius: '999px', background: 'var(--color-bg-muted)', overflow: 'hidden' }}>
                        <span className="portfolio-progress-fill" style={{ display: 'block', height: '100%', background: 'linear-gradient(90deg, var(--color-accent), var(--color-accent-strong))', transition: 'width var(--duration-slow) var(--ease-fluid)', width: `${project.progress}%` }} />
                        <em style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontStyle: 'normal', fontSize: 'var(--text-xs)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{project.progress}%</em>
                      </div>
                    </td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(project.budget)}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(project.spent)}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', borderBottom: '1px solid var(--color-border)', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(project.available)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <IntelligencePanel intelligence={intelligence} />

      <p className="dashboard-user-note" style={{ margin: 'var(--space-4) 0 0', color: 'var(--color-text-subtle)', fontSize: 'var(--text-xs)', textAlign: 'center' }}>Sesión de {userLabel}</p>
    </main>
  )
}