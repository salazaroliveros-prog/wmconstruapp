/**
 * Dominio de finanzas: movimientos financieros, balances por proyecto.
 * Implementa reglas de docs/04-esquema-datos-y-reglas.md y docs/02-especificacion-modulos.md.
 * Moneda: GTQ. Precisión: 2 decimales para totales.
 */

import type {
  CategoriaFinancieraGasto,
  CategoriaFinancieraIngreso,
  MovimientoFinanciero,
  ResultadoBalanceProyecto,
  SubcategoriaSubcontrato,
} from '../entities'

// =========================================================================
// Cálculo de balance por proyecto
// =========================================================================

export interface MovimientoFinancieroEntrada {
  id: string
  proyecto_id: string
  tipo: 'INGRESO' | 'GASTO'
  categoria: string
  subcategoria?: string
  proyecto_renglon_id?: string
  monto: number
  fecha: string
}

export const calcularBalanceProyecto = (
  movimientos: MovimientoFinancieroEntrada[],
): ResultadoBalanceProyecto => {
  const totalIngresos = round2(
    movimientos
      .filter((m) => m.tipo === 'INGRESO')
      .reduce((sum, m) => sum + m.monto, 0),
  )
  const totalGastos = round2(
    movimientos
      .filter((m) => m.tipo === 'GASTO')
      .reduce((sum, m) => sum + m.monto, 0),
  )
  const balanceNeto = round2(totalIngresos - totalGastos)

  const porCategoria = new Map<
    string,
    { ingresos: number; gastos: number; neto: number }
  >()

  for (const m of movimientos) {
    const cat = m.categoria
    const actual = porCategoria.get(cat) ?? { ingresos: 0, gastos: 0, neto: 0 }
    if (m.tipo === 'INGRESO') {
      actual.ingresos = round2(actual.ingresos + m.monto)
    } else {
      actual.gastos = round2(actual.gastos + m.monto)
    }
    actual.neto = round2(actual.ingresos - actual.gastos)
    porCategoria.set(cat, actual)
  }

  const porCategoriaObj: Record<string, { ingresos: number; gastos: number; neto: number }> = {}
  for (const [cat, val] of porCategoria) {
    porCategoriaObj[cat] = val
  }

  // Por renglón: comprado, despachado, requerido (se llena desde el exterior)
  const porRenglon: Record<string, { comprado: number; despachado: number; requerido: number }> = {}

  const estadoEjecucionPorcentual =
    totalIngresos > 0 ? round2((totalGastos / totalIngresos) * 100) : 0

  return {
    proyecto_id: movimientos[0]?.proyecto_id ?? '',
    total_ingresos: totalIngresos,
    total_gastos: totalGastos,
    balance_neto: balanceNeto,
    por_categoria: porCategoriaObj,
    por_renglon: porRenglon,
    estado_ejecucion_porcentual: estadoEjecucionPorcentual,
  }
}

// =========================================================================
// Utilidades
// =========================================================================

const round2 = (value: number): number =>
  Math.round(value * 100) / 100

// =========================================================================
// Validación de movimiento financiero
// =========================================================================

export const validarMovimientoFinanciero = (
  movimiento: Partial<MovimientoFinanciero>,
): { valido: boolean; errores: string[] } => {
  const errores: string[] = []

  if (!movimiento.proyecto_id) {
    errores.push('proyecto_id es requerido')
  }
  if (!movimiento.tipo) {
    errores.push('tipo es requerido (INGRESO o GASTO)')
  }
  if (!movimiento.categoria) {
    errores.push('categoria es requerida')
  }
  if (!movimiento.concepto) {
    errores.push('concepto es requerido')
  }
  if (!movimiento.fecha) {
    errores.push('fecha es requerida')
  }
  if (movimiento.monto === undefined || movimiento.monto === null) {
    errores.push('monto es requerido')
  } else if (movimiento.monto <= 0) {
    errores.push('monto debe ser mayor a 0')
  }

  // Validar subcategorías obligatorias para SUBCONTRATOS
  if (
    movimiento.categoria === 'SUBCONTRATOS' &&
    !movimiento.subcategoria
  ) {
    errores.push(
      'subcategoria es requerida para SUBCONTRATOS (MAQUINARIA, ANDAMIAJE, PARALES_TELESCOPICOS, MADERA, OTRO_SUBCONTRATO)',
    )
  }

  const subcategoriasValidas: SubcategoriaSubcontrato[] = [
    'MAQUINARIA',
    'ANDAMIAJE',
    'PARALES_TELESCOPICOS',
    'MADERA',
    'OTRO_SUBCONTRATO',
  ]
  if (
    movimiento.subcategoria &&
    movimiento.categoria === 'SUBCONTRATOS' &&
    !subcategoriasValidas.includes(
      movimiento.subcategoria as SubcategoriaSubcontrato,
    )
  ) {
    errores.push('subcategoria de subcontrato no válida')
  }

  return { valido: errores.length === 0, errores }
}

// =========================================================================
// Categorías válidas
// =========================================================================

export const CATEGORIAS_GASTO: CategoriaFinancieraGasto[] = [
  'MATERIALES',
  'EQUIPO_Y_HERRAMIENTAS',
  'SUBCONTRATOS',
  'GASTOS_PROPIOS',
  'COMBUSTIBLE',
  'GASTOS_DIRECTOS',
  'IMPREVISTOS',
  'PLANILLAS_MANO_OBRA',
]

export const SUBCATEGORIAS_SUBCONTRATO: SubcategoriaSubcontrato[] = [
  'MAQUINARIA',
  'ANDAMIAJE',
  'PARALES_TELESCOPICOS',
  'MADERA',
  'OTRO_SUBCONTRATO',
]

export const CATEGORIAS_INGRESO: CategoriaFinancieraIngreso[] = [
  'DISENO',
  'MEDICION_TERRENOS',
  'PLANIFICACION',
  'SUPERVISION',
  'ANTICIPOS_Y_AVANCES_OBRA',
  'OTROS_INGRESOS',
]
