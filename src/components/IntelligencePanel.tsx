import { useMemo, useState } from 'react'
import { DEPARTMENT_NAMES } from '../domain/departments'
import { estimateProject } from '../ai/estimator'
import { SEVERITY_LABEL, type Insight, type Intelligence } from '../ai'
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