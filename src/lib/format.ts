/**
 * Capa de formato centralizada.
 * Toda la presentación de valores (moneda, números, porcentajes, fechas)
 * pasa por aquí para garantizar consistencia visual y de idioma (es-GT).
 */

const LOCALE = 'es-GT'

/** Convierte un valor crudo (string) a número finito; 0 si no es numérico.
 * Soporta el formato es-GT: miles con punto y decimales con coma
 * (ej. "1.200,50"), el formato punto-decimal ("1234.5") y enteros simples.
 */
export const toNumber = (raw: string | number | null | undefined): number => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0
  if (!raw) return 0
  let normalized = raw.replace(/\s/g, '')
  // Formato es-GT: "1.200,50" -> quita puntos de miles y convierte coma decimal.
  if (normalized.includes('.') && normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (normalized.includes(',') && !normalized.includes('.')) {
    normalized = normalized.replace(',', '.')
  }
  const value = Number(normalized)
  return Number.isFinite(value) ? value : 0
}

/** Formatea un número con separador de miles. */
export const formatNumber = (value: number, fractionDigits = 0): string =>
  new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Number.isFinite(value) ? value : 0)

/** Formatea un valor como moneda (GTQ por defecto). */
export const formatCurrency = (value: number, currency = 'GTQ'): string =>
  new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0)

/** Formatea un precio unitario con 4 decimales (para APU e insumos). */
export const formatUnitPrice = (value: number): string =>
  new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'GTQ',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(Number.isFinite(value) ? value : 0)

/** Formatea un porcentaje (0–100) con símbolo. */
export const formatPercent = (value: number, fractionDigits = 0): string =>
  `${formatNumber(Number.isFinite(value) ? value : 0, fractionDigits)}%`

const parseDate = (iso: string | null | undefined): Date | null => {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Formatea una fecha ISO como fecha corta local (dd MMM yyyy). */
export const formatDate = (iso: string | null | undefined): string => {
  const date = parseDate(iso)
  if (!date) return '—'
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/** Formatea una fecha ISO incluyendo hora. */
export const formatDateTime = (iso: string | null | undefined): string => {
  const date = parseDate(iso)
  if (!date) return '—'
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/**
 * Devuelve una descripción relativa en español ("hace 5 min", "ayer", "hace 3 días").
 * Pensado para la lista de actividad reciente del dashboard.
 */
export const formatRelative = (iso: string | null | undefined): string => {
  const date = parseDate(iso)
  if (!date) return '—'
  const diffMs = Date.now() - date.getTime()
  const minutes = Math.round(diffMs / 60000)
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 30) return `hace ${days} días`
  return formatDate(iso)
}

/** Devuelve el nombre del periodo actual (mes + año) en español. */
export const currentPeriodLabel = (date = new Date()): string =>
  new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(date)

/** Iniciales a partir de un nombre (para avatares de actividad). */
export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || '•'