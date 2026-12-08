import { useEffect, useRef, useState, type CSSProperties } from 'react'

/** Contador monolítico para evitar ids de gradiente SVG duplicados cuando
 * hay varias sparklines en el mismo documento (ids duplicados rompen el
 * renderizado de gradientes en algunos navegadores). */
let gradientCounter = 0
const nextGradientId = (): string => `sparkline-${gradientCounter++}`

export interface SparklineProps {
  data: number[]
  color?: string
  width?: number | string
  height?: number | string
  showArea?: boolean
  showPoints?: boolean
  pointIndex?: number | null
  onPointHover?: (index: number, value: number) => void
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  animate?: boolean
}

/**
 * Mini-gráfico de línea (sparkline) para KPIs y tarjetas compactas.
 * Sin dependencias externas, puro SVG con animaciones.
 */
export function Sparkline({
  data,
  color = 'var(--color-accent)',
  width = '100%',
  height = 40,
  showArea = true,
  showPoints = false,
  pointIndex = null,
  onPointHover,
  ariaLabel = 'Tendencia',
  className = '',
  style,
  animate = true,
}: SparklineProps) {
  const [animatedProgress, setAnimatedProgress] = useState(0)

  if (data.length < 2) {
    return (
      <div
        className={`sparkline ${className}`}
        style={{ width, height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', ...style }}
        role="img"
        aria-label={ariaLabel}
      >
        —
      </div>
    )
  }

  const values = data.filter((v) => Number.isFinite(v))
  if (values.length < 2) {
    return (
      <div
        className={`sparkline ${className}`}
        style={{ width, height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', ...style }}
        role="img"
        aria-label={ariaLabel}
      >
        —
      </div>
    )
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const w = typeof width === 'number' ? width : parseFloat(String(width))
  const h = typeof height === 'number' ? height : parseFloat(String(height))
  const padding = 2

  const points = values.map((v, i) => {
    const x = padding + (i / (values.length - 1)) * (w - 2 * padding)
    const y = h - padding - ((v - min) / range) * (h - 2 * padding)
    return { x, y, v }
  })

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ')

  const areaD = points.length
    ? `M ${points[0].x} ${h - padding} ${pathD} L ${points[points.length - 1].x} ${h - padding} Z`
    : ''

  const gradientId = nextGradientId()
  const gradientUrl = (suffix: string) => `url(#${gradientId}-${suffix})`

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    if (!animate) return undefined
    const timer = setTimeout(() => {
      if (mounted.current) setAnimatedProgress(1)
    }, 50)
    return () => clearTimeout(timer)
  }, [animate])
  useEffect(() => () => { mounted.current = false }, [])

  return (
    <div
      className={`sparkline ${className}`}
      style={{ width, height, position: 'relative', ...style }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
        <defs>
          <linearGradient id={`${gradientId}-gradient`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={showArea ? 0.25 : 0} />
            <stop offset="100%" stopColor={color} stopOpacity={showArea ? 0.02 : 0} />
          </linearGradient>
          <linearGradient id={`${gradientId}-stroke`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={color} stopOpacity={0.3} />
          </linearGradient>
        </defs>
        {showArea && (
          <path
            d={areaD}
            fill={gradientUrl('gradient')}
            style={{ opacity: animatedProgress }}
          />
        )}
        <path
          d={pathD}
          stroke={gradientUrl('stroke')}
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={animate ? `${w * 2} ${w * 2}` : 'none'}
          strokeDashoffset={animate ? w * 2 * (1 - animatedProgress) : 0}
          style={{
            filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))',
            transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
        {showPoints &&
          points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={pointIndex === i ? 4 : 3}
              fill={pointIndex === i ? color : 'var(--color-bg)'}
              stroke={color}
              strokeWidth={pointIndex === i ? 0 : 1.5}
              style={{
                transition: 'r 120ms ease, stroke-width 120ms ease',
                cursor: onPointHover ? 'pointer' : 'default',
              }}
              onMouseEnter={() => onPointHover?.(i, p.v)}
              onMouseLeave={() => onPointHover?.(null as any, 0)}
            />
          ))}
      </svg>
      {/* Tooltip flotante */}
      {pointIndex !== null && points[pointIndex] && (
        <div
          style={{
            position: 'absolute',
            left: points[pointIndex].x,
            top: points[pointIndex].y - 28,
            transform: 'translateX(-50%)',
            padding: '2px 6px',
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--glass-border)',
            borderRadius: 'var(--radius-sm)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
            color: color,
            boxShadow: 'var(--shadow-sm)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            zIndex: 10,
          }}
        >
          {points[pointIndex].v.toLocaleString()}
        </div>
      )}
    </div>
  )
}

export interface InlineBarProps {
  data: Array<{ label: string; value: number; color?: string }>
  maxValue?: number
  height?: number
  gap?: number
  showLabels?: boolean
  showValues?: boolean
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  animate?: boolean
}

/**
 * Mini-barras horizontales apiladas o agrupadas para tarjetas compactas.
 * Con animación de entrada y hover interactivo.
 */
export function InlineBar({
  data,
  maxValue,
  height = 6,
  gap = 2,
  showLabels = true,
  showValues = true,
  ariaLabel = 'Distribución',
  className = '',
  style,
  animate = true,
}: InlineBarProps) {
  const [animatedWidths, setAnimatedWidths] = useState<number[]>([])

  const max = maxValue ?? Math.max(...data.map((d) => d.value), 1)

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    if (!animate || animatedWidths.length > 0) return undefined
    const timer = setTimeout(() => {
      if (mounted.current) setAnimatedWidths(data.map(() => 1))
    }, 50)
    return () => clearTimeout(timer)
  }, [animate, animatedWidths.length])
  useEffect(() => () => { mounted.current = false }, [])

  return (
    <div
      className={`inline-bar ${className}`}
      style={{ display: 'flex', flexDirection: 'column', gap, ...style }}
      role="img"
      aria-label={ariaLabel}
    >
      {data.map((item, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-xs)' }}>
          {showLabels && (
            <span
              style={{
                width: 75,
                flexShrink: 0,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                color: 'var(--color-text-muted)',
                fontWeight: 500,
              }}
            >
              {item.label}
            </span>
          )}
          <div style={{ flex: 1, position: 'relative', height }}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 999,
                background: 'var(--color-bg-muted)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: animate ? `${Math.min(100, (item.value / max) * 100 * (animatedWidths[i] || 0))}%` : `${Math.min(100, (item.value / max) * 100)}%`,
                borderRadius: 999,
                background: item.color || 'var(--color-accent)',
                transition: 'width var(--duration-slow) var(--ease-fluid)',
              }}
            />
            {/* Tooltip en hover */}
            <div
              style={{
                position: 'absolute',
                left: animate ? `${Math.min(100, (item.value / max) * 100 * (animatedWidths[i] || 0))}%` : `${Math.min(100, (item.value / max) * 100)}%`,
                top: '50%',
                transform: 'translate(-50%, -120%)',
                padding: '2px 6px',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--glass-border)',
                borderRadius: 'var(--radius-sm)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                color: item.color || 'var(--color-accent)',
                boxShadow: 'var(--shadow-sm)',
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                opacity: 0,
                transition: 'opacity var(--duration-fast) var(--ease-fluid)',
              }}
            >
              {item.value.toLocaleString()}
            </div>
          </div>
          {showValues && (
            <span
              style={{
                width: 55,
                flexShrink: 0,
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 600,
                color: 'var(--color-text)',
              }}
            >
              {item.value.toLocaleString()}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

export interface MiniDonutProps {
  data: Array<{ label: string; value: number; color: string }>
  size?: number
  thickness?: number
  centerValue?: string | number
  centerLabel?: string
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  animate?: boolean
}

/**
 * Mini-donut para tarjetas ultra-compactas.
 * Con animación de entrada y hover en segmentos.
 */
export function MiniDonut({
  data,
  size = 60,
  thickness = 6,
  centerValue,
  centerLabel = '',
  ariaLabel = 'Distribución',
  className = '',
  style,
  animate = true,
}: MiniDonutProps) {
  const [animatedOffsets, setAnimatedOffsets] = useState<number[]>([])
  const [hoveredSegment, setHoveredSegment] = useState<number | null>(null)

  const total = data.reduce((sum, item) => sum + item.value, 0)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0

  const segments = data.map((item) => {
    const fraction = total > 0 ? item.value / total : 0
    const dash = fraction * circumference
    const segment = { ...item, dash, gap: circumference - dash, offset: -offset }
    offset += dash
    return segment
  })

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    if (!animate || animatedOffsets.length > 0) return undefined
    const timer = setTimeout(() => {
      if (mounted.current) setAnimatedOffsets(segments.map(() => 0))
    }, 50)
    return () => clearTimeout(timer)
  }, [animate, animatedOffsets.length])
  useEffect(() => () => { mounted.current = false }, [])

  return (
    <div
      className={`mini-donut ${className}`}
      style={{ width: size, height: size, position: 'relative', ...style }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        {segments.map((segment, i) => (
          <circle
            key={segment.label}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth={thickness}
            strokeDasharray={`${segment.dash} ${segment.gap}`}
            strokeDashoffset={animate ? -offset + (circumference * (1 - (animatedOffsets[i] || 0))) : segment.offset}
            style={{
              transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1), stroke-width 0.2s ease',
              cursor: 'pointer',
              strokeWidth: hoveredSegment === i ? thickness + 1 : thickness,
              filter: hoveredSegment === i ? 'drop-shadow(0 0 4px currentColor)' : 'none',
            }}
            onMouseEnter={() => setHoveredSegment(i)}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <title>{`${segment.label}: ${segment.value}`}</title>
          </circle>
        ))}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          textAlign: 'center',
        }}
      >
        <strong style={{ fontSize: size * 0.2, fontWeight: 800, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
          {centerValue ?? total}
        </strong>
        {centerLabel && <span style={{ fontSize: size * 0.09, color: 'var(--color-text-muted)', lineHeight: 1 }}>{centerLabel}</span>}
      </div>
      {/* Leyenda interactiva */}
      <div style={{ position: 'absolute', bottom: -20, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', pointerEvents: 'auto' }}>
        {segments.map((segment, i) => (
          <span
            key={segment.label}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '1px 6px',
              borderRadius: 999,
              fontSize: 'var(--text-xs)',
              fontWeight: 500,
              color: segment.color,
              background: 'var(--color-bg-muted)',
              cursor: 'pointer',
              opacity: hoveredSegment === i ? 1 : 0.7,
              transition: 'opacity var(--duration-fast) var(--ease-fluid)',
            }}
            onMouseEnter={() => setHoveredSegment(i)}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <i style={{ width: 6, height: 6, borderRadius: '50%', background: segment.color }} />
            {segment.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Componente de gráfico de área compacto para dashboards
 */
export interface CompactAreaChartProps {
  data: number[]
  color?: string
  height?: number
  showGrid?: boolean
  showTooltip?: boolean
  ariaLabel?: string
  className?: string
  style?: CSSProperties
}

export function CompactAreaChart({
  data,
  color = 'var(--color-accent)',
  height = 60,
  showGrid = false,
  showTooltip = true,
  ariaLabel = 'Gráfico de área',
  className = '',
  style,
}: CompactAreaChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (data.length < 2) return null

  const values = data.filter((v) => Number.isFinite(v))
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const w = 100 // porcentaje
  const h = height
  const padding = 4

  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w
    const y = h - padding - ((v - min) / range) * (h - 2 * padding)
    return { x, y, v, originalIndex: i }
  })

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)}% ${p.y.toFixed(1)}px`).join(' ')
  const areaD = `M ${points[0].x}% ${h}px ${pathD} L ${points[points.length - 1].x}% ${h}px Z`

  return (
    <div
      className={`compact-area-chart ${className}`}
      style={{ width: '100%', height, position: 'relative', ...style }}
      role="img"
      aria-label={ariaLabel}
      onMouseMove={(e) => {
        if (!showTooltip) return
        const rect = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - rect.left
        const index = Math.round((x / rect.width) * (values.length - 1))
        setHoverIndex(Math.max(0, Math.min(values.length - 1, index)))
      }}
      onMouseLeave={() => setHoverIndex(null)}
    >
      <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`area-gradient-${color.replace(/[^a-z0-9]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {showGrid && (
          <g stroke="var(--color-border)" strokeWidth="0.5" opacity="0.5">
            {[0, 25, 50, 75, 100].map((p) => (
              <line key={p} x1={`${p}%`} y1="0" x2={`${p}%`} y2={`${h}px`} />
            ))}
            {[0, 25, 50, 75, 100].map((p) => (
              <line key={p} x1="0" y1={`${p}%`} x2={`${w}%`} y2={`${p}%`} />
            ))}
          </g>
        )}
        <path d={areaD} fill={`url(#area-gradient-${color.replace(/[^a-z0-9]/gi, '')})`} />
        <path d={pathD} stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {hoverIndex !== null && points[hoverIndex] && (
          <g>
            <circle
              cx={`${points[hoverIndex].x}%`}
              cy={`${points[hoverIndex].y}px`}
              r={4}
              fill={color}
              stroke="var(--color-bg)"
              strokeWidth={2}
            />
            <text
              x={`${points[hoverIndex].x}%`}
              y={`${points[hoverIndex].y - 8}px`}
              textAnchor="middle"
              fontSize="9"
              fill="var(--color-text)"
              fontWeight="600"
              pointerEvents="none"
            >
              {values[hoverIndex].toLocaleString()}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}