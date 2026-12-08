import { useMemo, useState } from 'react'
import { DEPARTMENT_NAMES } from '../domain/departments'
import { estimateProject } from '../ai/estimator'
import { SEVERITY_LABEL, type Insight, type Intelligence, type MarketPriceDatabase } from '../ai'
import type { ProjectEVM } from '../ai/advisor'
import type { SupervisorAdvice, ProjectBudgetVariance } from '../ai/supervisor'
import { formatCurrency, formatPercent } from '../lib/format'

interface IntelligencePanelProps {
  intelligence: Intelligence
}

const InsightList = ({ title, items }: { title: string; items: Insight[] }) => (
  <div className="ai-group">
    <h4>{title}</h4>
    {items.length === 0 ? (
      <p className="ai-empty">Sin observaciones.</p>
    ) : (
      <ul className="ai-list">
        {items.map((item) => (
          <li key={item.id} className={`ai-item ai-${item.severity}`}>
            <span className="ai-item-tag">{SEVERITY_LABEL[item.severity]}</span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.message}</p>
            </div>
          </li>
        ))}
      </ul>
    )}
  </div>
)

const EVMTable = ({ projects }: { projects: ProjectEVM[] }) => {
  if (projects.length === 0) return <p className="ai-empty">No hay proyectos con datos EVM.</p>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="ai-table">
        <thead>
          <tr>
            <th>Proyecto</th>
            <th>CPI</th>
            <th>SPI</th>
            <th>CV</th>
            <th>SV</th>
            <th>EAC</th>
            <th>ETC</th>
            <th>VAC</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {projects.map((p) => (
            <tr key={p.projectId} style={{ background: p.status === 'critical' ? 'var(--color-danger-soft)' : p.status !== 'on-track' ? 'var(--color-warning-soft)' : 'transparent' }}>
              <td><strong>{p.projectName}</strong></td>
              <td>{p.costPerformanceIndex.toFixed(2)}</td>
              <td>{p.schedulePerformanceIndex.toFixed(2)}</td>
              <td style={{ color: p.costVariance >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{p.costVariance >= 0 ? '+' : ''}{formatCurrency(p.costVariance)}</td>
              <td style={{ color: p.scheduleVariance >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{p.scheduleVariance >= 0 ? '+' : ''}{formatCurrency(p.scheduleVariance)}</td>
              <td>{formatCurrency(p.estimateAtCompletion)}</td>
              <td>{formatCurrency(p.estimateToComplete)}</td>
              <td style={{ color: p.varianceAtCompletion >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{p.varianceAtCompletion >= 0 ? '+' : ''}{formatCurrency(p.varianceAtCompletion)}</td>
              <td>
                <span className={`status-chip ${p.status === 'on-track' ? 'status-success' : p.status === 'critical' ? 'status-danger' : 'status-warning'}`} style={{ fontSize: 'var(--text-xs)', textTransform: 'capitalize' }}>
                  {p.status.replace('-', ' ')}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const EVMSummary = ({ summary }: { summary: Intelligence['advisor']['portfolioEVM'] }) => (
  <div className="ai-evm-summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
    <div className="ai-evm-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>CPI Promedio</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.avgCPI >= 1 ? 'var(--color-success)' : summary.avgCPI >= 0.9 ? 'var(--color-warning)' : 'var(--color-danger)' }}>{summary.avgCPI.toFixed(2)}</div>
    </div>
    <div className="ai-evm-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>SPI Promedio</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.avgSPI >= 1 ? 'var(--color-success)' : summary.avgSPI >= 0.9 ? 'var(--color-warning)' : 'var(--color-danger)' }}>{summary.avgSPI.toFixed(2)}</div>
    </div>
    <div className="ai-evm-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>EAC Total</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800 }}>{formatCurrency(summary.totalEAC)}</div>
    </div>
    <div className="ai-evm-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>VAC Total</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.totalVAC >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{summary.totalVAC >= 0 ? '+' : ''}{formatCurrency(summary.totalVAC)}</div>
    </div>
    <div className="ai-evm-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Proyectos en Riesgo</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.projectsAtRisk > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>{summary.projectsAtRisk}</div>
    </div>
  </div>
)

const BudgetVarianceTable = ({ variances }: { variances: ProjectBudgetVariance[] }) => {
  if (variances.length === 0) return <p className="ai-empty">No hay datos de varianza presupuestaria.</p>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="ai-table">
        <thead>
          <tr>
            <th>Proyecto</th>
            <th>Presupuesto</th>
            <th>Ejecutado</th>
            <th>Varianza</th>
            <th>Varianza %</th>
            <th>Ejecución %</th>
            <th>Avance %</th>
            <th>Proyectado</th>
            <th>Días est.</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {variances.map((v) => (
            <tr key={v.projectId} style={{ background: v.status === 'critical' || v.status === 'over-budget' ? 'var(--color-danger-soft)' : v.status === 'at-risk' ? 'var(--color-warning-soft)' : 'transparent' }}>
              <td><strong>{v.projectName}</strong></td>
              <td>{formatCurrency(v.budget)}</td>
              <td>{formatCurrency(v.spent)}</td>
              <td style={{ color: v.variance >= 0 ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: 600 }}>
                {v.variance >= 0 ? '+' : ''}{formatCurrency(v.variance)}
              </td>
              <td style={{ color: v.variancePercent >= 0 ? 'var(--color-success)' : 'var(--color-danger)', fontWeight: 600 }}>
                {v.variancePercent >= 0 ? '+' : ''}{v.variancePercent.toFixed(1)}%
              </td>
              <td>{v.executionRate.toFixed(1)}%</td>
              <td>{v.progress}%</td>
              <td>{v.projectedFinalCost ? formatCurrency(v.projectedFinalCost) : '—'}</td>
              <td>{v.estimatedDaysToComplete ? `${v.estimatedDaysToComplete} días` : '—'}</td>
              <td>
                <span className={`status-chip ${v.status === 'on-track' ? 'status-success' : v.status === 'critical' || v.status === 'over-budget' ? 'status-danger' : 'status-warning'}`} style={{ fontSize: 'var(--text-xs)', textTransform: 'capitalize' }}>
                  {v.status.replace('-', ' ')}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const BudgetVarianceSummary = ({ summary }: { summary: SupervisorAdvice['portfolioVariance'] }) => (
  <div className="ai-budget-summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
    <div className="ai-budget-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Presupuesto Total</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800 }}>{formatCurrency(summary.totalBudget)}</div>
    </div>
    <div className="ai-budget-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Ejecutado</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800 }}>{formatCurrency(summary.totalSpent)}</div>
    </div>
    <div className="ai-budget-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Varianza</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.totalVariance >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
        {summary.totalVariance >= 0 ? '+' : ''}{formatCurrency(summary.totalVariance)}
      </div>
    </div>
    <div className="ai-budget-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Sobre Presupuesto</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.projectsOverBudget > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>{summary.projectsOverBudget}</div>
    </div>
    <div className="ai-budget-card glass-subtle" style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>En Riesgo</div>
      <div style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: summary.projectsAtRisk > 0 ? 'var(--color-warning)' : 'var(--color-success)' }}>{summary.projectsAtRisk}</div>
    </div>
  </div>
)

const MarketPricesSection = ({ db }: { db: MarketPriceDatabase }) => {
  const concepts = Object.values(db.byConcept)
  if (concepts.length === 0) return null

  const topConcepts = concepts
    .filter((c) => c.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)

  return (
    <div className="ai-market-section" style={{ marginBottom: 'var(--space-5)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--glass-granular), var(--glass-bg)', border: '1px solid var(--glass-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>💰 Precios de Mercado (Historial Local)</h3>
        <span className="ai-badge">{concepts.length} conceptos · {db.totalEntries} observaciones</span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="ai-table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Unidad</th>
              <th>Depto</th>
              <th>Obs.</th>
              <th>Mín</th>
              <th>Prom</th>
              <th>Máx</th>
              <th>P75</th>
              <th>Último</th>
              <th>Tendencia</th>
            </tr>
          </thead>
          <tbody>
            {topConcepts.map((c) => (
              <tr key={`${c.concept}|${c.unit}|${c.department}`}>
                <td><strong>{c.concept}</strong></td>
                <td>{c.unit}</td>
                <td>{c.department || 'Global'}</td>
                <td>{c.count}</td>
                <td>{formatCurrency(c.minPrice)}</td>
                <td>{formatCurrency(c.avgPrice)}</td>
                <td>{formatCurrency(c.maxPrice)}</td>
                <td style={{ fontWeight: 600, color: 'var(--color-accent)' }}>{formatCurrency(c.p75)}</td>
                <td>{formatCurrency(c.latestPrice)}</td>
                <td>
                  <span className={`status-chip ${c.trend === 'up' ? 'status-warning' : c.trend === 'down' ? 'status-success' : 'status-neutral'}`} style={{ fontSize: 'var(--text-xs)' }}>
                    {c.trend === 'up' ? '📈 Subiendo' : c.trend === 'down' ? '📉 Bajando' : '➡️ Estable'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function IntelligencePanel({ intelligence }: IntelligencePanelProps) {
  const { advisor, supervisor, lessons } = intelligence
  const [department, setDepartment] = useState<string>(DEPARTMENT_NAMES[0])
  const [area, setArea] = useState<string>('120')
  const estimate = useMemo(() => estimateProject(department, Number(area)), [department, area])

  return (
    <section className="ai-panel" aria-label="Inteligencia del portafolio">
      <div className="ai-header">
        <div>
          <p className="eyebrow">Inteligencia local</p>
          <h2>Asistente del portafolio</h2>
        </div>
        <span className="ai-badge">Motor heurístico · sin servicios externos</span>
      </div>

      {/* Análisis EVM (Valor Ganado) */}
      {advisor.projectEVM.length > 0 && (
        <div className="ai-evm-section" style={{ marginBottom: 'var(--space-5)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--glass-granular), var(--glass-bg)', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
            <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>📊 Análisis de Valor Ganado (EVM)</h3>
            <span className="ai-badge">CPI/SPI por proyecto</span>
          </div>
          <EVMSummary summary={advisor.portfolioEVM} />
          <EVMTable projects={advisor.projectEVM} />
        </div>
      )}

      {/* Análisis de Varianza Presupuestaria */}
      {supervisor.budgetVariance && supervisor.budgetVariance.length > 0 && (
        <div className="ai-budget-section" style={{ marginBottom: 'var(--space-5)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--glass-granular), var(--glass-bg)', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
            <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>💰 Varianza Presupuestaria</h3>
            <span className="ai-badge">Presupuesto vs Ejecutado</span>
          </div>
          <BudgetVarianceSummary summary={supervisor.portfolioVariance} />
          <BudgetVarianceTable variances={supervisor.budgetVariance} />
        </div>
      )}

      {/* Precios de Mercado */}
      {intelligence.marketPrices && Object.keys(intelligence.marketPrices.byConcept).length > 0 && (
        <MarketPricesSection db={intelligence.marketPrices} />
      )}

      {/* Estimador por m² y departamento */}
      <div className="ai-estimator">
        <div className="ai-estimator-form">
          <label>
            <span>Departamento</span>
            <select value={department} onChange={(event) => setDepartment(event.target.value)}>
              {DEPARTMENT_NAMES.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Área (m²)</span>
            <input
              type="number"
              min={0}
              value={area}
              onChange={(event) => setArea(event.target.value)}
            />
          </label>
        </div>
        <div className="ai-estimate-result">
          <div className="ai-estimate-kpis">
            <div><span>Costo / m²</span><strong>{formatCurrency(estimate.perM2)}</strong></div>
            <div><span>Materiales</span><strong>{formatCurrency(estimate.material)}</strong></div>
            <div><span>Mano de obra</span><strong>{formatCurrency(estimate.labor)}</strong></div>
            <div className="ai-estimate-total"><span>Total estimado</span><strong>{formatCurrency(estimate.total)}</strong></div>
          </div>
          {estimate.area > 0 && (
            <table className="ai-table">
              <thead>
                <tr><th>Renglón</th><th>Unidad</th><th>Cantidad</th><th>P. unitario</th><th>Total</th></tr>
              </thead>
              <tbody>
                {estimate.rows.map((row) => (
                  <tr key={row.concept}>
                    <td>{row.concept}</td>
                    <td>{row.unit}</td>
                    <td>{row.quantity}</td>
                    <td>{formatCurrency(row.unitPrice)}</td>
                    <td>{formatCurrency(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Sugerencias */}
      <div className="ai-groups">
        <InsightList title="Asesor financiero" items={advisor.suggestions} />
        <InsightList title="Ingeniero supervisor" items={[...supervisor.risks, ...supervisor.suggestions]} />
        <InsightList title="Historial y mejoras" items={lessons} />
      </div>

      <p className="ai-footnote">
        Portafolio: {intelligence.portfolio.summary.total} proyecto(s) · Avance promedio {formatPercent(intelligence.portfolio.summary.avgProgress)} · Ejecución {formatPercent(intelligence.portfolio.summary.executionRate)}.
        Las sugerencias son estimaciones locales editables; no sustituyen la validación de un profesional.
      </p>
    </section>
  )
}