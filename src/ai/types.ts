/** Tipos compartidos del motor de inteligencia local. */
export type Severity = 'info' | 'success' | 'warning' | 'critical'

export interface Insight {
  id: string
  severity: Severity
  title: string
  message: string
  /** Proyecto relacionado (opcional). */
  project?: string
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  info: 'Información',
  success: 'Óptimo',
  warning: 'Atención',
  critical: 'Crítico',
}