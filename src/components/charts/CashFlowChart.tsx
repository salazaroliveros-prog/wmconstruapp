import { useState } from 'react'
import { formatCurrency } from '../../lib/format'

export interface CashFlowDatum {
  label: string
  income: number
  expense: number
}

interface CashFlowChartProps {
  data: CashFlowDatum[]
  ariaLabel?: string
}

/** Flujo de efectivo por mes: barras agrupadas ingresos vs. gastos. */
export default function CashFlowChart({ data, ariaLabel = 'Flujo de efectivo' }: CashFlowChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.flatMap((item) => [item.income, item.expense]))

  if (data.length === 0 || data.every((item) => item.income === 0 && item.expense === 0)) {
    return <p className="chart-empty">Sin movimientos de efectivo. Registra gastos y facturas.</p>
  }

  return (
    <div className="cash-chart" role="img" aria-label={ariaLabel}>
      <div className="bar-chart-legend">
        <span><i style={{ background: 'var(--color-success)' }} />Ingresos</span>
        <span><i style={{ background: 'var(--color-danger)' }} />Gastos</span>
      </div>
      <div className="cash-bars">
        {data.map((item, index) => (
          <div
            key={item.label}
            className={`cash-col ${active === index ? 'is-active' : ''}`}
            style={{ position: 'relative' }}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
          >
            {active === index && (
              <div
                className="cash-tooltip"
                style={{
                  marginBottom: 'var(--space-2)',
                  padding: 'var(--space-1) var(--space-2)',
                }}
              >
                <strong>{item.label}</strong>
                <span>Ingresos: {formatCurrency(item.income)}</span>
                <span>Gastos: {formatCurrency(item.expense)}</span>
              </div>
            )}
            <div className="cash-pair">
              <span className="cash-bar cash-income" style={{ height: `${(item.income / max) * 100}%` }} />
              <span className="cash-bar cash-expense" style={{ height: `${(item.expense / max) * 100}%` }} />
            </div>
            <span className="cash-label">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}