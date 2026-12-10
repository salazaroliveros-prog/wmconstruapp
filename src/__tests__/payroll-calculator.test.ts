import { describe, expect, it } from 'vitest'
import type {
  AsistenciaDiaria,
  ContratoPersonal,
  Personal,
} from '../domain/entities'
import { calcularPlanillaProyecto, puedeTransicionarPlanilla } from '../domain/hr/payroll'

const personal: Personal[] = [
  {
    id: 'pers-01',
    nombres: 'Juan',
    apellidos: 'Pérez',
    dpi: '1234567890123',
    especialidad_puesto: 'Albañil',
    salario_diario_base: 100,
    estado: 'ACTIVO',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

const contratos: ContratoPersonal[] = [
  {
    id: 'cont-01',
    codigo_contrato: 'CONT-001',
    personal_id: 'pers-01',
    proyecto_id: 'proy-01',
    puesto_asignado: 'Albañil',
    salario_diario_pactado: 100,
    bonificacion_diaria: 10,
    fecha_inicio: '2026-01-01',
    estado: 'VIGENTE',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

const personalMap = new Map<string, Personal>([['pers-01', personal[0]]])

describe('domain/hr/payroll', () => {
  it('calcula planilla de un trabajador con días, horas extra y bonificación', () => {
    const asistencias: AsistenciaDiaria[] = [
      {
        id: 'asis-01',
        proyecto_id: 'proy-01',
        contrato_id: 'cont-01',
        personal_id: 'pers-01',
        fecha: '2026-12-01',
        estado_asistencia: 'PRESENTE',
        horas_ordinarias: 8,
        horas_extra: 2,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'asis-02',
        proyecto_id: 'proy-01',
        contrato_id: 'cont-01',
        personal_id: 'pers-01',
        fecha: '2026-12-02',
        estado_asistencia: 'MEDIO_DIA',
        horas_ordinarias: 4,
        horas_extra: 0,
        created_at: '2026-12-02T00:00:00Z',
        updated_at: '2026-12-02T00:00:00Z',
      },
    ]

    const resultado = calcularPlanillaProyecto({
      planilla_id: 'plan-01',
      proyecto_id: 'proy-01',
      tipo_periodo: 'SEMANAL',
      periodo_inicio: '2026-12-01',
      periodo_fin: '2026-12-07',
      contratos,
      asistencias,
      personalMap,
      factor_hora_extra: 1.5,
    })

    expect(resultado.detalles).toHaveLength(1)
    const d = resultado.detalles[0]
    // días trabajados = 1 (presente) + 0.5 (medio día) = 1.5
    expect(d.dias_trabajados).toBe(1.5)
    // monto ordinario = 1.5 * 100 = 150
    expect(d.monto_ordinario).toBe(150)
    // horas extra = 2 * (100/8) * 1.5 = 37.5
    expect(d.monto_horas_extra).toBe(37.5)
    // bonificaciones = 1.5 * 10 = 15
    expect(d.bonificaciones).toBe(15)
    // liquido = 150 + 37.5 + 15 = 202.5
    expect(d.liquido_recibir).toBe(202.5)

    expect(resultado.total_devengado).toBe(202.5)
    expect(resultado.total_liquido_pagar).toBe(202.5)
  })

  it('ignora contratos que no están vigentes', () => {
    const contratoRescindido: ContratoPersonal = { ...contratos[0], id: 'cont-02', estado: 'RESCINDIDO' }
    const resultado = calcularPlanillaProyecto({
      planilla_id: 'plan-01',
      proyecto_id: 'proy-01',
      tipo_periodo: 'SEMANAL',
      periodo_inicio: '2026-12-01',
      periodo_fin: '2026-12-07',
      contratos: [...contratos, contratoRescindido],
      asistencias: [],
      personalMap,
    })

    expect(resultado.detalles).toHaveLength(1)
    expect(resultado.total_devengado).toBe(0)
  })

  it('transiciones válidas de planilla: BORRADOR -> APROBADA -> PAGADA', () => {
    expect(puedeTransicionarPlanilla('BORRADOR', 'APROBADA')).toBe(true)
    expect(puedeTransicionarPlanilla('APROBADA', 'PAGADA')).toBe(true)
    expect(puedeTransicionarPlanilla('PAGADA', 'APROBADA')).toBe(false)
    expect(puedeTransicionarPlanilla('BORRADOR', 'PAGADA')).toBe(false)
  })
})