/**
 * Tipos del motor de cálculo APU (Análisis de Precios Unitarios).
 * Implementa las fórmulas de docs/03-calculos-apu-y-tiempos.md.
 * Precisión: 4 decimales para unitarios, 2 decimales para totales monetarios.
 */

import type {
  Department,
  Insumo,
  Money,
  Proyecto,
  ResultadoCalculoAPU,
  Tipologia,
} from '../entities'
import { toMoney } from '../entities'

// =========================================================================
// Tipos de entrada para el cálculo
// =========================================================================
export interface APUCalculationInput {
  proyecto: Proyecto
  departamento: Department
  insumos: Insumo[]
  /** Renglones a calcular, con insumos asignados y cantidades. */
  renglones: Array<{
    proyecto_renglon_id: string
    orden_cronologico: number
    fase_constructiva: string
    nombre: string
    unidad_medida: string
    cantidad_presupuestada: number
    cuadrillas_asignadas: number
    rendimiento_mo_diario: number
    materiales: Array<{
      insumo_id: string
      cantidad_unitaria: number        // rendimiento técnico por 1 unidad de renglón
      porcentaje_desperdicio?: number  // %, default del insumo si no se especifica
    }>
    mano_obra: Array<{
      insumo_id: string
      cantidad_unitaria: number
    }>
    equipo: Array<{
      insumo_id: string
      cantidad_unitaria: number
    }>
  }>
  porcentajes: {
    indirectos: number
    utilidad: number
    imprevistos: number
    impuestos: number
  }
}

// =========================================================================
// Funciones de redondeo controlado
// =========================================================================

/** Redondeo a 4 decimales (precios unitarios, rendimientos, factores). */
export const round4 = (value: number): number =>
  Math.round(value * 10000) / 10000

/** Redondeo a 2 decimales (totales monetarios). */
export const round2 = (value: number): number =>
  Math.round(value * 100) / 100

// =========================================================================
// Ajuste regional por departamento
// =========================================================================

export const calcularPrecioUnitarioAjustado = (
  insumo: Insumo,
  departamento: Department,
): number => {
  const precioBase = insumo.precio_base_gtq
  const factorMateriales = departamento.factor_materiales ?? 1
  const factorManoObra = departamento.factor_mano_obra ?? 1
  const factorTransporte = departamento.factor_transporte ?? 1

  switch (insumo.tipo) {
    case 'MATERIAL':
      return round4(precioBase * factorMateriales)
    case 'MANO_OBRA':
      return round4(precioBase * factorManoObra)
    case 'EQUIPO_HERRAMIENTA':
      return round4(precioBase * ((factorMateriales + factorTransporte) / 2))
    default:
      return round4(precioBase)
  }
}

// =========================================================================
// Motor de cálculo APU
// =========================================================================

export const calcularPresupuestoAPU = (
  input: APUCalculationInput,
): ResultadoCalculoAPU => {
  const { proyecto, departamento, insumos, renglones, porcentajes } = input

  const insumoMap = new Map(insumos.map((i) => [i.id, i]))

  const pctIndirectos = porcentajes.indirectos / 100
  const pctUtilidad = porcentajes.utilidad / 100
  const pctImprevistos = porcentajes.imprevistos / 100
  const pctImpuestos = porcentajes.impuestos / 100
  const factorVenta = 1 + pctIndirectos + pctUtilidad + pctImprevistos + pctImpuestos

  let costoDirectoTotal = 0
  let duracionTotalDias = 0

  const renglonesResultado = renglones.map((renglon) => {
    const insumo = (id: string): Insumo | undefined => insumoMap.get(id)

    // --- Materiales con desperdicio ---
    const materialesResultado = renglon.materiales.map((m) => {
      const ins = insumo(m.insumo_id)
      if (!ins) {
        throw new Error(`Insumo no encontrado: ${m.insumo_id}`)
      }
      const porcentajeDesperdicio =
        m.porcentaje_desperdicio ?? ins.porcentaje_desperdicio_default ?? 0
      const cantidadTeorica = round4(
        renglon.cantidad_presupuestada * m.cantidad_unitaria,
      )
      const cantidadTotalRequerida = round4(
        cantidadTeorica * (1 + porcentajeDesperdicio / 100),
      )
      const puAjustado = calcularPrecioUnitarioAjustado(ins, departamento)
      const subtotalMaterial = round2(
        cantidadTotalRequerida * puAjustado,
      )

      return {
        insumo_id: ins.id,
        insumo_nombre: ins.nombre,
        cantidad_teorica: round4(cantidadTeorica),
        porcentaje_desperdicio: round4(porcentajeDesperdicio),
        cantidad_total_requerida: round4(cantidadTotalRequerida),
        precio_unitario_presupuestado: puAjustado,
        subtotal_material: subtotalMaterial,
      }
    })

    const puMateriales = round4(
      materialesResultado.reduce(
        (sum, mat) =>
          sum +
          mat.cantidad_total_requerida / renglon.cantidad_presupuestada *
          mat.precio_unitario_presupuestado,
        0,
      ),
    )

    // --- Mano de obra ---
    const puManoObra = round4(
      renglon.mano_obra.reduce((sum, mo) => {
        const ins = insumo(mo.insumo_id)
        if (!ins) return 0
        const puAjustado = calcularPrecioUnitarioAjustado(ins, departamento)
        return sum + mo.cantidad_unitaria * puAjustado
      }, 0),
    )

    // --- Equipo ---
    const puEquipo = round4(
      renglon.equipo.reduce((sum, eq) => {
        const ins = insumo(eq.insumo_id)
        if (!ins) return 0
        const puAjustado = calcularPrecioUnitarioAjustado(ins, departamento)
        return sum + eq.cantidad_unitaria * puAjustado
      }, 0),
    )

    const puDirecto = round4(puMateriales + puManoObra + puEquipo)
    const puVenta = round4(puDirecto * factorVenta)

    const subtotalDirecto = round2(
      renglon.cantidad_presupuestada * puDirecto,
    )
    const subtotalVenta = round2(
      renglon.cantidad_presupuestada * puVenta,
    )

    // --- Duración en días hábiles ---
    let diasEstimados = 0
    if (renglon.cantidad_presupuestada > 0 && renglon.rendimiento_mo_diario > 0) {
      const jornadasRequeridas =
        renglon.cantidad_presupuestada / renglon.rendimiento_mo_diario
      diasEstimados = Math.max(
        1,
        Math.ceil(jornadasRequeridas / Math.max(renglon.cuadrillas_asignadas, 1)),
      )
    }

    costoDirectoTotal += subtotalDirecto
    duracionTotalDias += diasEstimados

    return {
      proyecto_renglon_id: renglon.proyecto_renglon_id,
      orden_cronologico: renglon.orden_cronologico,
      fase_constructiva: renglon.fase_constructiva,
      nombre: renglon.nombre,
      unidad_medida: renglon.unidad_medida,
      cantidad_presupuestada: round4(renglon.cantidad_presupuestada),
      cuadrillas_asignadas: renglon.cuadrillas_asignadas,
      rendimiento_mo_diario: round4(renglon.rendimiento_mo_diario),
      dias_estimados: diasEstimados,
      pu_materiales: puMateriales,
      pu_mano_obra: puManoObra,
      pu_equipo: puEquipo,
      precio_unitario_directo: puDirecto,
      precio_unitario_venta: puVenta,
      subtotal_directo: subtotalDirecto,
      subtotal_venta: subtotalVenta,
      materiales: materialesResultado,
    }
  })

  // --- Totales del presupuesto ---
  const costoDirectoTotalRounded = round2(costoDirectoTotal)
  const montoIndirectos = round2(costoDirectoTotalRounded * pctIndirectos)
  const montoUtilidad = round2(costoDirectoTotalRounded * pctUtilidad)
  const montoImprevistos = round2(costoDirectoTotalRounded * pctImprevistos)
  const baseImponible = round2(
    costoDirectoTotalRounded +
      montoIndirectos +
      montoUtilidad +
      montoImprevistos,
  )
  const montoImpuestos = round2(baseImponible * pctImpuestos)
  const precioVentaTotal = round2(baseImponible + montoImpuestos)

  return {
    proyecto_id: proyecto.id,
    presupuesto_id: '', // se asigna al persistir
    renglones: renglonesResultado,
    costo_directo_total: costoDirectoTotalRounded,
    monto_indirectos: montoIndirectos,
    monto_utilidad: montoUtilidad,
    monto_imprevistos: montoImprevistos,
    base_imponible: baseImponible,
    monto_impuestos: montoImpuestos,
    precio_venta_total: precioVentaTotal,
    duracion_total_dias_habiles: duracionTotalDias,
  }
}

// =========================================================================
// Helper para crear Money desde cálculos
// =========================================================================

export const moneyFromAPU = (
  resultado: ResultadoCalculoAPU,
): { subtotalVenta: Money; total: Money; costoDirecto: Money } => ({
  subtotalVenta: toMoney(resultado.precio_venta_total),
  total: toMoney(resultado.precio_venta_total),
  costoDirecto: toMoney(resultado.costo_directo_total),
})
