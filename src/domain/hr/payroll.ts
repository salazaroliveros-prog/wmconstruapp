/**
 * Dominio de RRHH: planillas, asistencia y contratos para Guatemala.
 * Implementa reglas de docs/07-rrhh-contratos-asistencia-planillas.md y
 * planillas_y_planilla_detalles.md.
 * Moneda: GTQ. Precisión: 2 decimales para montos, 4 para tarifas unitarias.
 */

import type {
  AsistenciaDiaria,
  ContratoPersonal,
  EstadoPlanilla,
  Personal,
  Planilla,
  PlanillaDetalle,
  ResultadoPlanilla,
  TipoPeriodoPlanilla,
} from '../entities'

// =========================================================================
// Cálculo de planilla por trabajador
// =========================================================================

export interface PlanillaDetalleCalculo {
  personal_id: string
  nombre_completo: string
  puesto_asignado: string
  contrato_id: string
  dias_trabajados: number      // 2 decimales
  monto_ordinario: number      // 2 decimales
  monto_horas_extra: number    // 2 decimales
  bonificaciones: number       // 2 decimales
  deducciones_anticipos: number // 2 decimales
  liquido_recibir: number      // 2 decimales
}

export interface CalcularPlanillaInput {
  planilla_id: string
  proyecto_id: string
  tipo_periodo: TipoPeriodoPlanilla
  periodo_inicio: string   // DATE
  periodo_fin: string      // DATE
  contratos: ContratoPersonal[]
  asistencias: AsistenciaDiaria[]
  personalMap: Map<string, Personal>
  factor_hora_extra?: number // default 1.50
}

// =========================================================================
// Motor de cálculo de planilla
// =========================================================================

export const calcularPlanillaProyecto = (
  input: CalcularPlanillaInput,
): ResultadoPlanilla => {
  const {
    contratos,
    asistencias,
    personalMap,
    factor_hora_extra = 1.50,
  } = input

  const detalles: PlanillaDetalleCalculo[] = []

  for (const contrato of contratos) {
    if (contrato.estado !== 'VIGENTE') continue

    const personal = personalMap.get(contrato.personal_id)
    if (!personal) continue

    // Filtrar asistencias de este contrato en el período
    const asistenciasContrato = asistencias.filter(
      (a) =>
        a.contrato_id === contrato.id &&
        a.fecha >= input.periodo_inicio &&
        a.fecha <= input.periodo_fin,
    )

    // Calcular días trabajados (suma de jornadas efectivas)
    const diasTrabajados = round2(
      asistenciasContrato.reduce((sum, a) => {
        switch (a.estado_asistencia) {
          case 'PRESENTE':
            return sum + 1.0
          case 'MEDIO_DIA':
            return sum + 0.5
          default:
            return sum
        }
      }, 0),
    )

    const horasExtraTotales = round2(
      asistenciasContrato.reduce((sum, a) => sum + (a.horas_extra ?? 0), 0),
    )

    const salarioDiario = contrato.salario_diario_pactado
    const bonificacionDiaria = contrato.bonificacion_diaria ?? 0

    const montoOrdinario = round2(diasTrabajados * salarioDiario)
    const montoHorasExtra = round2(
      horasExtraTotales *
        (salarioDiario / 8) *
        factor_hora_extra,
    )
    const bonificaciones = round2(diasTrabajados * bonificacionDiaria)

    // Deducciones: se reciben del sistema de anticipos (aquí asumimos 0 si no se proveen)
    const deduccionesAnticipos = 0 // se integra con módulo de anticipos externo

    const liquidoRecibir = round2(
      montoOrdinario + montoHorasExtra + bonificaciones - deduccionesAnticipos,
    )

    detalles.push({
      personal_id: personal.id,
      nombre_completo: `${personal.nombres} ${personal.apellidos}`,
      puesto_asignado: contrato.puesto_asignado,
      contrato_id: contrato.id,
      dias_trabajados: diasTrabajados,
      monto_ordinario: montoOrdinario,
      monto_horas_extra: montoHorasExtra,
      bonificaciones: bonificaciones,
      deducciones_anticipos: deduccionesAnticipos,
      liquido_recibir: liquidoRecibir,
    })
  }

  const totalDevengado = round2(
    detalles.reduce((sum, d) => sum + d.monto_ordinario + d.monto_horas_extra + d.bonificaciones, 0),
  )
  const totalDeducciones = round2(
    detalles.reduce((sum, d) => sum + d.deducciones_anticipos, 0),
  )
  const totalLiquidoPagar = round2(
    detalles.reduce((sum, d) => sum + d.liquido_recibir, 0),
  )

  return {
    planilla_id: input.planilla_id,
    proyecto_id: input.proyecto_id,
    periodo_inicio: input.periodo_inicio,
    periodo_fin: input.periodo_fin,
    tipo_periodo: input.tipo_periodo,
    total_devengado: totalDevengado,
    total_deducciones: totalDeducciones,
    total_liquido_pagar: totalLiquidoPagar,
    detalles: detalles.map((d) => ({
      personal_id: d.personal_id,
      nombre_completo: d.nombre_completo,
      puesto_asignado: d.puesto_asignado,
      dias_trabajados: d.dias_trabajados,
      monto_ordinario: d.monto_ordinario,
      monto_horas_extra: d.monto_horas_extra,
      bonificaciones: d.bonificaciones,
      deducciones_anticipos: d.deducciones_anticipos,
      liquido_recibir: d.liquido_recibir,
      created_at: new Date().toISOString(),
    })),
  }
}

// =========================================================================
// Transición de estado de planilla
// =========================================================================

export const puedeTransicionarPlanilla = (
  estadoActual: EstadoPlanilla,
  estadoSiguiente: EstadoPlanilla,
): boolean => {
  const transicionesValidas: Record<EstadoPlanilla, EstadoPlanilla[]> = {
    BORRADOR: ['APROBADA'],
    APROBADA: ['PAGADA'],
    PAGADA: [],
  }
  return transicionesValidas[estadoActual]?.includes(estadoSiguiente) ?? false
}

// =========================================================================
// Utilidades
// =========================================================================

const round2 = (value: number): number =>
  Math.round(value * 100) / 100
