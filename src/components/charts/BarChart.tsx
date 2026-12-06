import { useState } from 'react'
import { formatCurrency } from '../../lib/format'

export interface BarDatum {
  label: string
  primary: number
  secondary: number
}

interface BarChartProps {
  data: BarDatum[]
  primaryLabel?: string
  secondaryLabel?: string
  primaryColor?: string
  secondaryColor?: string
  ariaLabel?: string
}

/** Barras horizontales comparativas (presupuesto vs. ejecutado) con tooltip. */
export default function BarChart({
  data,
  primaryLabel = 'Presupuesto',
  secondaryLabel = 'Ejecutado',
  primaryColor = 'var(--color-accent)',
  secondaryColor = 'var(--color-primary)',
  ariaLabel = 'Comparativa por proyecto',
}: BarChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.flatMap((item) => [item.primary, item.secondary]))

  if (data.length === 0) {
    return <p className="chart-empty">Sin proyectos para comparar.</p>
  }

  return (
    <div className="bar-chart" role="img" aria-label={ariaLabel}>
      <div className="bar-chart-legend">
        <span><i style={{ background: primaryColor }} />{primaryLabel}</span>
        <span><i style={{ background: secondaryColor }} />{secondaryLabel}</span>
      </div>
      {data.map((item, index) => (
        <div
          key={item.label}
          className={`bar-row ${active === index ? 'is-active' : ''}`}
          onMouseEnter={() => setActive(index)}
          onMouseLeave={() => setActive(null)}
        >
          <div className="bar-row-head">
            <span className="bar-label" title={item.label}>{item.label}</span>
            {active === index && (
              <span className="bar-tooltip">
                {primaryLabel}: {formatCurrency(item.primary)} · {secondaryLabel}: {formatCurrency(item.secondary)}
              </span>
            )}
          </div>
          <div className="bar-track">
            <span className="bar-fill bar-primary" style={{ width: `${(item.primary / max) * 100}%`, background: primaryColor }} />
            <span className="bar-fill bar-secondary" style={{ width: `${(item.secondary / max) * 100}%`, background: secondaryColor }} />
          </div>
        </div>
      ))}
    </div>
  )
}