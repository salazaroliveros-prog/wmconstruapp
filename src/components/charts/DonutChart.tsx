import { useMemo, useState } from 'react'

export interface DonutDatum {
  label: string
  value: number
  color: string
}

interface DonutChartProps {
  data: DonutDatum[]
  size?: number
  thickness?: number
  centerLabel?: string
  ariaLabel?: string
}

/** Donut interactivo: al pasar el cursor muestra el segmento y su valor. */
export default function DonutChart({
  data,
  size = 180,
  thickness = 26,
  centerLabel = 'Total',
  ariaLabel = 'Distribución',
}: DonutChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const total = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data])
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0

  const segments = data.map((item, index) => {
    const fraction = total > 0 ? item.value / total : 0
    const dash = fraction * circumference
    const segment = {
      ...item,
      index,
      dash,
      gap: circumference - dash,
      offset: -offset,
    }
    offset += dash
    return segment
  })

  const focused = active !== null ? data[active] : null

  return (
    <div className="donut-chart" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel}
      >
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {segments.map((segment) => (
            <circle
              key={segment.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={active === segment.index ? thickness + 4 : thickness}
              strokeDasharray={`${segment.dash} ${segment.gap}`}
              strokeDashoffset={segment.offset}
              opacity={active === null || active === segment.index ? 1 : 0.35}
              onMouseEnter={() => setActive(segment.index)}
              onMouseLeave={() => setActive(null)}
              style={{ transition: 'opacity 160ms ease, stroke-width 160ms ease', cursor: 'pointer' }}
            >
              <title>{`${segment.label}: ${segment.value}`}</title>
            </circle>
          ))}
        </g>
      </svg>
      <div className="donut-chart-center">
        <strong>{focused ? focused.value : total}</strong>
        <span>{focused ? focused.label : centerLabel}</span>
      </div>
    </div>
  )
}