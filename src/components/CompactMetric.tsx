import { useState, type CSSProperties } from 'react'

export interface CompactMetricProps {
  label: string
  value: string | number
  trend?: string
  trendColor?: 'success' | 'warning' | 'danger' | 'neutral'
  icon?: React.ReactNode
  variant?: 'primary' | 'default' | 'subtle'
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  style?: CSSProperties
  className?: string
  sparkline?: number[]
  animate?: boolean
}

/**
 * Métrica ultra-compacta para KPIs densos en dashboard y módulos.
 * Variantes: primary (acento dorado), default (vidrio), subtle (mínimo).
 * Tamaños: sm (12px value), md (16px value), lg (24px value).
 * Con sparkline opcional y animaciones de entrada.
 */
export default function CompactMetric({
  label,
  value,
  trend,
  trendColor = 'neutral',
  icon,
  variant = 'default',
  size = 'md',
  onClick,
  style,
  className,
  sparkline,
  animate = true,
}: CompactMetricProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [animatedValue, setAnimatedValue] = useState(false)

  const sizeStyles = {
    sm: { labelSize: 'var(--text-xs)', valueSize: 'var(--text-sm)', gap: 'var(--space-1)', padding: 'var(--space-2) var(--space-3)' },
    md: { labelSize: 'var(--text-xs)', valueSize: 'var(--text-base)', gap: 'var(--space-1)', padding: 'var(--space-3)' },
    lg: { labelSize: 'var(--text-sm)', valueSize: 'var(--text-xl)', gap: 'var(--space-2)', padding: 'var(--space-4)' },
  }

  const s = sizeStyles[size]
  const trendColors: Record<string, string> = {
    success: 'var(--color-success)',
    warning: 'var(--color-warning)',
    danger: 'var(--color-danger)',
    neutral: 'var(--color-text-subtle)',
  }

  const variantStyles: Record<string, CSSProperties> = {
    primary: {
      background:
        'radial-gradient(120% 120% at 0% 0%, rgba(255, 255, 255, 0.55), transparent 55%),' +
        'linear-gradient(135deg, rgba(227, 168, 28, 0.18), rgba(255, 255, 255, 0.06)),' +
        'var(--glass-bg)',
      borderColor: 'rgba(227, 168, 28, 0.3)',
    },
    default: {
      background: 'var(--glass-granular), var(--glass-bg)',
      borderColor: 'var(--glass-border)',
    },
    subtle: {
      background: 'var(--color-bg-muted)',
      borderColor: 'var(--color-border)',
    },
  }

  const v = variantStyles[variant]
  const cursor = onClick ? 'pointer' : 'default'

  // Animación de entrada del valor
  if (animate) {
    setTimeout(() => setAnimatedValue(true), 50)
  }

  return (
    <div
      className={`compact-metric ${className || ''}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: s.gap,
        padding: s.padding,
        borderRadius: 'var(--radius-md)',
        border: `1px solid ${v.borderColor}`,
        background: v.background,
        boxShadow: 'var(--glass-highlight), var(--shadow-xs)',
        backdropFilter: 'blur(var(--glass-blur)) saturate(140%)',
        WebkitBackdropFilter: 'blur(var(--glass-blur)) saturate(140%)',
        cursor,
        transition: 'box-shadow var(--duration-base) var(--ease-fluid), transform var(--duration-fast) var(--ease-fluid), border-color var(--duration-base) var(--ease-fluid)',
        ...style,
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick() } }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
        <span
          style={{
            fontSize: s.labelSize,
            color: 'var(--color-text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            fontWeight: 600,
          }}
        >
          {label}
        </span>
        {icon && <span style={{ fontSize: s.valueSize, opacity: 0.6, transition: 'transform var(--duration-base) var(--ease-fluid)' }}>{icon}</span>}
      </div>
      <strong
        style={{
          fontSize: s.valueSize,
          fontWeight: 800,
          color: 'var(--color-text)',
          lineHeight: 'var(--leading-tight)',
          fontVariantNumeric: 'tabular-nums',
          opacity: animatedValue ? 1 : 0,
          transform: animatedValue ? 'translateY(0)' : 'translateY(4px)',
          transition: 'opacity var(--duration-slow) var(--ease-fluid), transform var(--duration-slow) var(--ease-fluid), color var(--duration-base) var(--ease-fluid)',
        } as CSSProperties}
      >
        {value}
      </strong>
      {sparkline && sparkline.length > 1 && (
        <div
          style={{
            height: size === 'sm' ? 16 : size === 'md' ? 20 : 28,
            opacity: isHovered ? 1 : 0.5,
            transition: 'opacity var(--duration-fast) var(--ease-fluid)',
          }}
        >
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
            <defs>
              <linearGradient id={`metric-sparkline-${label.replace(/\s/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={trendColors[trendColor]} stopOpacity={0.3} />
                <stop offset="100%" stopColor={trendColors[trendColor]} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path
              d={(() => {
                const values = sparkline.filter((v) => Number.isFinite(v))
                if (values.length < 2) return ''
                const min = Math.min(...values)
                const max = Math.max(...values)
                const range = max - min || 1
                return values.map((v, i) => {
                  const x = (i / (values.length - 1)) * 100
                  const y = 20 - ((v - min) / range) * 16
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
                }).join(' ')
              })()}
              stroke={trendColors[trendColor]}
              strokeWidth={1.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={animate ? '200 200' : 'none'}
              strokeDashoffset={animate && !animatedValue ? 200 : 0}
              style={{
                transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </svg>
        </div>
      )}
      {trend && (
        <span
          style={{
            fontSize: 'var(--text-xs)',
            color: trendColors[trendColor],
            fontWeight: 500,
            opacity: animatedValue ? 1 : 0,
            transition: 'opacity var(--duration-base) var(--ease-fluid) 0.1s',
          }}
        >
          {trend}
        </span>
      )}
    </div>
  )
}