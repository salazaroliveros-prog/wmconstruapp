/**
 * Estimador de presupuesto por m² y departamento (referencia local).
 * Sugiere precios de materiales y mano de obra y un desglose por renglones.
 */
import { resolveDepartment } from '../domain/departments'
import { formatCurrency } from '../lib/format'
import type { Insight } from './types'

export interface EstimateRow {
  concept: string
  unit: string
  quantity: number
  unitPrice: number
  total: number
}

export interface Estimate {
  department: string
  area: number
  materialPerM2: number
  laborPerM2: number
  material: number
  labor: number
  total: number
  perM2: number
  rows: EstimateRow[]
  suggestions: Insight[]
}

/** Reparto típico por renglones (fracción del costo de materiales / mano de obra). */
const MATERIAL_SPLIT: Array<{ concept: string; unit: string; share: number }> = [
  { concept: 'Cimentación', unit: 'm2', share: 0.18 },
  { concept: 'Estructura (concreto/acero)', unit: 'm2', share: 0.32 },
  { concept: 'Muros y divisions', unit: 'm2', share: 0.2 },
  { concept: 'Instalaciones (eléctrica/hidráulica)', unit: 'm2', share: 0.15 },
  { concept: 'Acabados', unit: 'm2', share: 0.15 },
]

const LABOR_SPLIT: Array<{ concept: string; unit: string; share: number }> = [
  { concept: 'Cuadrilla de cimentación', unit: 'm2', share: 0.22 },
  { concept: 'Cuadrilla de estructura', unit: 'm2', share: 0.34 },
  { concept: 'Cuadrilla de muros', unit: 'm2', share: 0.2 },
  { concept: 'Cuadrilla de acabados', unit: 'm2', share: 0.24 },
]

export const estimateProject = (department: string, area: number): Estimate => {
  const dept = resolveDepartment(department)
  const safeArea = Number.isFinite(area) && area > 0 ? area : 0
  const material = Math.round(dept.materialPerM2 * safeArea)
  const labor = Math.round(dept.laborPerM2 * safeArea)
  const total = material + labor
  const perM2 = dept.materialPerM2 + dept.laborPerM2

  const rows: EstimateRow[] = [
    ...MATERIAL_SPLIT.map((item) => ({
      concept: item.concept,
      unit: item.unit,
      quantity: safeArea,
      unitPrice: Math.round(dept.materialPerM2 * item.share),
      total: Math.round(material * item.share),
    })),
    ...LABOR_SPLIT.map((item) => ({
      concept: item.concept,
      unit: item.unit,
      quantity: safeArea,
      unitPrice: Math.round(dept.laborPerM2 * item.share),
      total: Math.round(labor * item.share),
    })),
  ]

  const suggestions: Insight[] = []
  if (safeArea <= 0) {
    suggestions.push({
      id: 'est-empty',
      severity: 'info',
      title: 'Ingresa el área',
      message: 'Indica el área en m² y el departamento para estimar materiales y mano de obra.',
    })
  } else {
    suggestions.push({
      id: 'est-ok',
      severity: 'success',
      title: `Estimación para ${dept.name}`,
      message: `Costo base ${formatCurrency(perM2)}/m² · Total ${formatCurrency(total)} para ${safeArea} m².`,
    })
    if (dept.factor >= 1.05) {
      suggestions.push({
        id: 'est-factor',
        severity: 'info',
        title: 'Zona de costo alto',
        message: `${dept.name} tiene un factor ${dept.factor.toFixed(2)}× sobre el base. Revisa fletes y disponibilidad local.`,
      })
    }
  }

  return {
    department: dept.name,
    area: safeArea,
    materialPerM2: dept.materialPerM2,
    laborPerM2: dept.laborPerM2,
    material,
    labor,
    total,
    perM2,
    rows,
    suggestions,
  }
}