import { describe, expect, it } from 'vitest'
import type { Department, Insumo, Proyecto } from '../domain/entities'
import { calcularPresupuestoAPU, round2, round4 } from '../domain/apu/calculator'

const departamento: Department = {
  id: 'depto-01',
  codigo: 'GT-01',
  nombre: 'Guatemala',
  region: 'Metropolitana',
  factor_materiales: 1,
  factor_mano_obra: 1,
  factor_transporte: 1,
}

const insumos: Insumo[] = [
  {
    id: 'ins-material-01',
    codigo: 'MAT-01',
    tipo: 'MATERIAL',
    nombre: 'Cemento',
    unidad_medida: 'saco',
    precio_base_gtq: 50,
    porcentaje_desperdicio_default: 5,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ins-mo-01',
    codigo: 'MO-01',
    tipo: 'MANO_OBRA',
    nombre: 'Albañil',
    unidad_medida: 'jornada',
    precio_base_gtq: 100,
    porcentaje_desperdicio_default: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ins-equipo-01',
    codigo: 'EQ-01',
    tipo: 'EQUIPO_HERRAMIENTA',
    nombre: 'Andamio',
    unidad_medida: 'jornada',
    precio_base_gtq: 200,
    porcentaje_desperdicio_default: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

const proyecto: Proyecto = {
  id: 'proy-01',
  codigo_proyecto: 'PROY-001',
  cliente_id: 'cli-01',
  departamento_id: 'depto-01',
  municipio: 'Guatemala',
  nombre_proyecto: 'Vivienda Piloto',
  tipologia: 'RESIDENCIALES',
  estado: 'BORRADOR',
  porcentaje_indirectos: 12,
  porcentaje_utilidad: 10,
  porcentaje_imprevistos: 5,
  porcentaje_impuestos: 12,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const porcentajes = { indirectos: 12, utilidad: 10, imprevistos: 5, impuestos: 12 }

describe('domain/apu/calculator', () => {
  it('round4 y round2 redondean con la precisión esperada', () => {
    expect(round4(1.23456)).toBe(1.2346)
    expect(round4(1.23444)).toBe(1.2344)
    expect(round2(1.235)).toBe(1.24)
    expect(round2(1.234)).toBe(1.23)
  })

  it('aplica el factor regional de materiales al precio unitario', () => {
    const material: Insumo = { ...insumos[0], precio_base_gtq: 100 }
    const deptoFactor2: Department = { ...departamento, factor_materiales: 2 }
    const resultado = calcularPresupuestoAPU({
      proyecto,
      departamento: deptoFactor2,
      insumos: [material],
      renglones: [
        {
          proyecto_renglon_id: 'r1',
          orden_cronologico: 1,
          fase_constructiva: 'Cimentación',
          nombre: 'Muros',
          unidad_medida: 'm2',
          cantidad_presupuestada: 10,
          cuadrillas_asignadas: 1,
          rendimiento_mo_diario: 5,
          materiales: [{ insumo_id: material.id, cantidad_unitaria: 1, porcentaje_desperdicio: 0 }],
          mano_obra: [],
          equipo: [],
        },
      ],
      porcentajes,
    })
    expect(resultado.renglones[0].pu_materiales).toBe(200)
  })

  it('calcula un renglón completo con materiales, mano de obra, equipo, indirectos, utilidad, imprevistos e IVA', () => {
    const resultado = calcularPresupuestoAPU({
      proyecto,
      departamento,
      insumos,
      renglones: [
        {
          proyecto_renglon_id: 'r1',
          orden_cronologico: 1,
          fase_constructiva: 'Cimentación',
          nombre: 'Muros de bloque',
          unidad_medida: 'm2',
          cantidad_presupuestada: 100,
          cuadrillas_asignadas: 2,
          rendimiento_mo_diario: 10,
          materiales: [
            { insumo_id: 'ins-material-01', cantidad_unitaria: 0.5, porcentaje_desperdicio: 10 },
          ],
          mano_obra: [{ insumo_id: 'ins-mo-01', cantidad_unitaria: 0.2 }],
          equipo: [{ insumo_id: 'ins-equipo-01', cantidad_unitaria: 0.1 }],
        },
      ],
      porcentajes,
    })

    const r = resultado.renglones[0]

    expect(r.materiales[0].cantidad_teorica).toBe(50)
    expect(r.materiales[0].cantidad_total_requerida).toBe(55)
    expect(r.materiales[0].precio_unitario_presupuestado).toBe(50)
    expect(r.materiales[0].subtotal_material).toBe(2750)

    expect(r.pu_materiales).toBe(27.5)
    expect(r.pu_mano_obra).toBe(20)
    expect(r.pu_equipo).toBe(20)

    expect(r.precio_unitario_directo).toBe(67.5)
    expect(r.precio_unitario_venta).toBe(93.825)

    expect(r.subtotal_directo).toBe(6750)
    expect(r.subtotal_venta).toBe(9382.5)

    expect(r.dias_estimados).toBe(5)
  })

  it('calcula totales del presupuesto: indirectos, utilidad, imprevistos, base imponible, IVA y precio de venta', () => {
    const resultado = calcularPresupuestoAPU({
      proyecto,
      departamento,
      insumos,
      renglones: [
        {
          proyecto_renglon_id: 'r1',
          orden_cronologico: 1,
          fase_constructiva: 'Cimentación',
          nombre: 'Muros',
          unidad_medida: 'm2',
          cantidad_presupuestada: 100,
          cuadrillas_asignadas: 2,
          rendimiento_mo_diario: 10,
          materiales: [{ insumo_id: 'ins-material-01', cantidad_unitaria: 0.5, porcentaje_desperdicio: 10 }],
          mano_obra: [{ insumo_id: 'ins-mo-01', cantidad_unitaria: 0.2 }],
          equipo: [{ insumo_id: 'ins-equipo-01', cantidad_unitaria: 0.1 }],
        },
      ],
      porcentajes,
    })

    expect(resultado.costo_directo_total).toBe(6750)
    expect(resultado.monto_indirectos).toBe(810)
    expect(resultado.monto_utilidad).toBe(675)
    expect(resultado.monto_imprevistos).toBe(337.5)
    expect(resultado.base_imponible).toBe(8572.5)
    expect(resultado.monto_impuestos).toBe(1028.7)
    expect(resultado.precio_venta_total).toBe(9601.2)
    expect(resultado.duracion_total_dias_habiles).toBe(5)
  })

  it('lanza error si un insumo asignado no existe en el catálogo', () => {
    expect(() =>
      calcularPresupuestoAPU({
        proyecto,
        departamento,
        insumos: [],
        renglones: [
          {
            proyecto_renglon_id: 'r1',
            orden_cronologico: 1,
            fase_constructiva: 'Cimentación',
            nombre: 'Muros',
            unidad_medida: 'm2',
            cantidad_presupuestada: 10,
            cuadrillas_asignadas: 1,
            rendimiento_mo_diario: 5,
            materiales: [{ insumo_id: 'ins-inexistente', cantidad_unitaria: 1 }],
            mano_obra: [],
            equipo: [],
          },
        ],
        porcentajes,
      }),
    ).toThrow(/Insumo no encontrado/)
  })
})