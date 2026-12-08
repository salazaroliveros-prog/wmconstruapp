/**
 * Motor de precios de mercado local: aprende de cotizaciones y presupuestos
 * aprobados para sugerir precios actuales por material, región y proveedor.
 * No usa servicios externos; todo se basa en datos históricos del usuario.
 */
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, fieldText, recordStatus } from '../domain/records'
import { normalize } from '../domain/project'
import type { Insight } from './types'

export interface MarketPriceEntry {
  /** Concepto/material (ej: "Cemento Portland", "Varilla 3/8") */
  concept: string
  /** Unidad de medida (ej: "saco", "kg", "m2", "m3") */
  unit: string
  /** Departamento/región */
  department: string
  /** Precio unitario observado */
  unitPrice: number
  /** Fuente del dato */
  source: 'quote' | 'budget' | 'manual'
  /** ID del registro origen */
  sourceId: string
  /** Fecha de la observación */
  date: string
  /** Proveedor (si está disponible) */
  supplier?: string
  /** Proyecto asociado */
  project?: string
}

export interface MarketPriceStats {
  concept: string
  unit: string
  department: string
  count: number
  minPrice: number
  maxPrice: number
  avgPrice: number
  medianPrice: number
  p25: number
  p75: number
  latestPrice: number
  latestDate: string
  trend: 'up' | 'down' | 'stable'
  entries: MarketPriceEntry[]
}

export interface MarketPriceDatabase {
  byConcept: Record<string, MarketPriceStats>
  lastUpdated: number
  totalEntries: number
}

/** Clave de almacenamiento en localStorage */
const MARKET_PRICES_KEY = 'wmconstruapp:marketPrices:v1'

/** Extrae entradas de precios de cotizaciones aprobadas */
const extractFromQuotes = (quotes: ModuleRecord[]): MarketPriceEntry[] => {
  const entries: MarketPriceEntry[] = []
  quotes.forEach((quote) => {
    if (recordStatus(quote).toLowerCase() !== 'aprobada') return
    const concept = fieldText(quote, 'concept') || fieldText(quote, 'client') || 'Concepto general'
    const amount = fieldNumber(quote, 'amount')
    const project = fieldText(quote, 'project')
    const date = fieldText(quote, 'date') || quote.updatedAt
    if (amount > 0 && concept) {
      entries.push({
        concept: concept.trim(),
        unit: 'global',
        department: '',
        unitPrice: amount,
        source: 'quote',
        sourceId: quote.id,
        date,
        project,
      })
    }
  })
  return entries
}

/** Extrae entradas de precios de partidas APU aprobadas/ejecutadas */
const extractFromBudgets = (budgets: ModuleRecord[], projects: ModuleRecord[]): MarketPriceEntry[] => {
  const entries: MarketPriceEntry[] = []
  const projectDeptMap = new Map<string, string>()
  projects.forEach((p) => {
    const name = fieldText(p, 'name')
    const dept = fieldText(p, 'department')
    if (name) projectDeptMap.set(name, dept)
  })

  budgets.forEach((budget) => {
    const status = recordStatus(budget).toLowerCase()
    if (status !== 'aprobado' && status !== 'ejecutado') return
    const concept = fieldText(budget, 'concept')
    const unitPrice = fieldNumber(budget, 'unitPrice')
    const unit = fieldText(budget, 'unit')
    const project = fieldText(budget, 'project')
    const date = budget.updatedAt
    const supplier = fieldText(budget, 'supplier')
    if (unitPrice > 0 && concept) {
      entries.push({
        concept: concept.trim(),
        unit: unit || 'unid',
        department: projectDeptMap.get(project) || '',
        unitPrice,
        source: 'budget',
        sourceId: budget.id,
        date,
        supplier,
        project,
      })
    }
  })
  return entries
}

/** Calcula estadísticas agregadas para un grupo de entradas */
const computeStats = (entries: MarketPriceEntry[]): MarketPriceStats => {
  const sorted = [...entries].sort((a, b) => a.unitPrice - b.unitPrice)
  const prices = sorted.map((e) => e.unitPrice)
  const count = prices.length
  const sum = prices.reduce((a, b) => a + b, 0)
  const avgPrice = sum / count
  const minPrice = prices[0]
  const maxPrice = prices[count - 1]
  const medianPrice = count % 2 === 0
    ? (prices[count / 2 - 1] + prices[count / 2]) / 2
    : prices[Math.floor(count / 2)]
  const p25 = prices[Math.floor(count * 0.25)]
  const p75 = prices[Math.floor(count * 0.75)]

  // Tendencia: comparar último vs promedio anterior
  const latestEntry = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
  const previousAvg = count > 1 ? (sum - latestEntry.unitPrice) / (count - 1) : latestEntry.unitPrice
  let trend: 'up' | 'down' | 'stable' = 'stable'
  if (latestEntry.unitPrice > previousAvg * 1.05) trend = 'up'
  else if (latestEntry.unitPrice < previousAvg * 0.95) trend = 'down'

  return {
    concept: entries[0].concept,
    unit: entries[0].unit,
    department: entries[0].department,
    count,
    minPrice,
    maxPrice,
    avgPrice: Math.round(avgPrice * 100) / 100,
    medianPrice: Math.round(medianPrice * 100) / 100,
    p25: Math.round(p25 * 100) / 100,
    p75: Math.round(p75 * 100) / 100,
    latestPrice: latestEntry.unitPrice,
    latestDate: latestEntry.date,
    trend,
    entries: sorted,
  }
}

/** Agrupa entradas por concepto + unidad + departamento */
const groupEntries = (entries: MarketPriceEntry[]): Map<string, MarketPriceEntry[]> => {
  const groups = new Map<string, MarketPriceEntry[]>()
  entries.forEach((entry) => {
    const key = `${normalize(entry.concept)}|${normalize(entry.unit)}|${normalize(entry.department)}`
    const group = groups.get(key) || []
    group.push(entry)
    groups.set(key, group)
  })
  return groups
}

/** Construye la base de datos de precios de mercado a partir de todos los módulos */
export const buildMarketPrices = (byModule: Record<string, ModuleRecord[]>): MarketPriceDatabase => {
  const quotes = byModule.quotes ?? []
  const budgets = byModule.budgets ?? []
  const projects = byModule.projects ?? []

  const allEntries = [
    ...extractFromQuotes(quotes),
    ...extractFromBudgets(budgets, projects),
  ]

  const groups = groupEntries(allEntries)
  const byConcept: Record<string, MarketPriceStats> = {}

  groups.forEach((entries, key) => {
    if (entries.length >= 1) {
      byConcept[key] = computeStats(entries)
    }
  })

  return {
    byConcept,
    lastUpdated: Date.now(),
    totalEntries: allEntries.length,
  }
}

/** Obtiene precio sugerido para un concepto en un departamento */
export const getMarketPrice = (
  db: MarketPriceDatabase,
  concept: string,
  unit: string,
  department: string
): MarketPriceStats | null => {
  const key = `${normalize(concept)}|${normalize(unit)}|${normalize(department)}`
  const exact = db.byConcept[key]
  if (exact) return exact

  // Fallback: mismo concepto+unidad, cualquier departamento
  const fallbackKey = Object.keys(db.byConcept).find((k) =>
    k.startsWith(`${normalize(concept)}|${normalize(unit)}|`)
  )
  if (fallbackKey) return db.byConcept[fallbackKey]

  // Fallback 2: solo concepto
  const conceptKey = Object.keys(db.byConcept).find((k) =>
    k.startsWith(`${normalize(concept)}|`)
  )
  if (conceptKey) return db.byConcept[conceptKey]

  return null
}

/** Genera sugerencias de precios para una partida APU */
export const suggestBudgetPrices = (
  db: MarketPriceDatabase,
  projectDepartment: string,
  concepts: Array<{ concept: string; unit: string }>
): Array<{ concept: string; unit: string; suggestedPrice: number; confidence: 'high' | 'medium' | 'low'; stats?: MarketPriceStats }> => {
  return concepts.map(({ concept, unit }) => {
    const stats = getMarketPrice(db, concept, unit, projectDepartment)
    if (!stats) {
      return { concept, unit, suggestedPrice: 0, confidence: 'low' as const }
    }
    const confidence = stats.count >= 5 ? 'high' : stats.count >= 2 ? 'medium' : 'low'
    // Usar percentil 75 como precio sugerido (conservador)
    return {
      concept,
      unit,
      suggestedPrice: stats.p75,
      confidence,
      stats,
    }
  })
}

/** Persiste la base de datos en localStorage */
export const saveMarketPrices = (db: MarketPriceDatabase): void => {
  try {
    localStorage.setItem(MARKET_PRICES_KEY, JSON.stringify(db))
  } catch {
    // Ignorar errores de cuota
  }
}

/** Carga la base de datos desde localStorage */
export const loadMarketPrices = (): MarketPriceDatabase | null => {
  try {
    const raw = localStorage.getItem(MARKET_PRICES_KEY)
    if (!raw) return null
    return JSON.parse(raw) as MarketPriceDatabase
  } catch {
    return null
  }
}

/** Actualiza la base de datos con nuevos datos y persiste */
export const refreshMarketPrices = (byModule: Record<string, ModuleRecord[]>): MarketPriceDatabase => {
  const db = buildMarketPrices(byModule)
  saveMarketPrices(db)
  return db
}

/** Obtiene insights de precios para el panel de inteligencia */
export const getMarketPriceInsights = (db: MarketPriceDatabase): Insight[] => {
  const insights: Insight[] = []
  const concepts = Object.values(db.byConcept)

  if (concepts.length === 0) {
    insights.push({
      id: 'market-empty',
      severity: 'info',
      title: 'Sin historial de precios',
      message: 'Aprueba cotizaciones y partidas APU para construir la base de precios de mercado local.',
    })
    return insights
  }

  // Conceptos con mayor volatilidad
  const volatile = concepts
    .filter((c) => c.count >= 3)
    .sort((a, b) => (b.maxPrice - b.minPrice) / b.avgPrice - (a.maxPrice - a.minPrice) / a.avgPrice)
    .slice(0, 3)

  volatile.forEach((c) => {
    const variance = ((c.maxPrice - c.minPrice) / c.avgPrice * 100).toFixed(0)
    insights.push({
      id: `market-volatile-${c.concept}`,
      severity: 'warning',
      title: `Alta variabilidad: ${c.concept}`,
      message: `Rango ${formatCurrency(c.minPrice)}–${formatCurrency(c.maxPrice)} (${variance}% variación). Promedio: ${formatCurrency(c.avgPrice)}/${c.unit}. Verifica proveedores.`,
    })
  })

  // Tendencias al alza
  const rising = concepts.filter((c) => c.trend === 'up' && c.count >= 2).slice(0, 3)
  rising.forEach((c) => {
    insights.push({
      id: `market-rising-${c.concept}`,
      severity: 'warning',
      title: `Precio en alza: ${c.concept}`,
      message: `Último: ${formatCurrency(c.latestPrice)}/${c.unit} (${c.latestDate}). Promedio histórico: ${formatCurrency(c.avgPrice)}. Considera comprar anticipado.`,
    })
  })

  // Resumen general
  insights.push({
    id: 'market-summary',
    severity: 'success',
    title: 'Base de precios activa',
    message: `${concepts.length} conceptos con ${db.totalEntries} observaciones. Última actualización: ${new Date(db.lastUpdated).toLocaleDateString()}.`,
  })

  return insights
}

// Helper para formatear moneda (importar de lib/format en uso real)
const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', minimumFractionDigits: 0 }).format(value)