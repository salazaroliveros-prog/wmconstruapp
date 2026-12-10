import { describe, expect, it } from 'vitest'
import type {
  Compra,
  CompraDetalle,
  Cotizacion,
  CotizacionEstado,
  MovimientoBodega,
  MovimientoFinanciero,
  Proyecto,
  ProyectoRenglon,
  TipoMovimientoBodega,
} from '../domain/entities'
import {
  aprobarCotizacionYActivarEjecucion,
  crearMovimientoBodega,
  puedeTransicionarCotizacion,
  procesarCompraPorRenglones,
  validarDisponibilidadBodega,
} from '../domain/execution/quotes-and-warehouse'

const proyecto: Proyecto = {
  id: 'proy-01',
  codigo_proyecto: 'PROY-001',
  cliente_id: 'cli-01',
  departamento_id: 'depto-01',
  municipio: 'Guatemala',
  nombre_proyecto: 'Vivienda',
  tipologia: 'RESIDENCIALES',
  estado: 'COTIZADO',
  porcentaje_indirectos: 12,
  porcentaje_utilidad: 10,
  porcentaje_imprevistos: 5,
  porcentaje_impuestos: 12,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const cotizacionEnviada: Cotizacion = {
  id: 'cot-01',
  numero_cotizacion: 'COT-001',
  proyecto_id: 'proy-01',
  presupuesto_id: 'pres-01',
  cliente_id: 'cli-01',
  fecha_emision: '2026-12-01',
  dias_validez: 15,
  estado: 'ENVIADA' as CotizacionEstado,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

const renglones: ProyectoRenglon[] = [
  {
    id: 'reng-01',
    presupuesto_id: 'pres-01',
    proyecto_id: 'proy-01',
    orden_cronologico: 1,
    fase_constructiva: 'Cimentación',
    nombre: 'Muros',
    unidad_medida: 'm2',
    cantidad_presupuestada: 100,
    cuadrillas_asignadas: 2,
    rendimiento_mo_diario: 10,
    dias_estimados: 5,
    pu_materiales: 27.5,
    pu_mano_obra: 20,
    pu_equipo: 20,
    precio_unitario_directo: 67.5,
    precio_unitario_venta: 93.825,
    subtotal_directo: 6750,
    subtotal_venta: 9382.5,
    estado_ejecucion: 'PENDIENTE',
    porcentaje_avance_fisico: 0,
    es_renglon_extra: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

describe('domain/execution/quotes-and-warehouse', () => {
  it('transiciones válidas de cotización', () => {
    expect(puedeTransicionarCotizacion('BORRADOR', 'ENVIADA')).toBe(true)
    expect(puedeTransicionarCotizacion('ENVIADA', 'APROBADA')).toBe(true)
    expect(puedeTransicionarCotizacion('ENVIADA', 'RECHAZADA')).toBe(true)
    expect(puedeTransicionarCotizacion('APROBADA', 'ENVIADA')).toBe(false)
  })

  it('aprobar cotización activa modo ejecución y pone renglones en ACTIVO', () => {
    const resultado = aprobarCotizacionYActivarEjecucion(cotizacionEnviada, proyecto, renglones)

    expect(resultado.proyecto.estado).toBe('EN_EJECUCION')
    expect(resultado.renglonesActivados).toHaveLength(1)
    expect(resultado.renglonesActivados[0].estado_ejecucion).toBe('ACTIVO')
    expect(resultado.mensaje).toContain('PROY-001')
    expect(resultado.proyecto.fecha_inicio_real).toBeDefined()
  })

  it('no aprobar cotización que no está ENVIADA', () => {
    const borrador: Cotizacion = { ...cotizacionEnviada, estado: 'BORRADOR' as CotizacionEstado }
    expect(() => aprobarCotizacionYActivarEjecucion(borrador, proyecto, renglones)).toThrow(/Solo se pueden aprobar cotizaciones en estado ENVIADA/)
  })

  it('procesar compra genera movimiento financiero y detecta sobrecompra', () => {
    const compra: Omit<Compra, 'id' | 'created_at' | 'updated_at'> = {
      proyecto_id: 'proy-01',
      proveedor: 'Ferretería Central',
      numero_factura_recibo: 'FAC-001',
      fecha_compra: '2026-12-01',
      monto_total: 0,
      estado: 'REGISTRADA',
    }

    const detalles: Omit<CompraDetalle, 'id' | 'compra_id' | 'created_at'>[] = [
      {
        proyecto_renglon_id: 'reng-01',
        insumo_id: 'ins-01',
        descripcion_item: 'Cemento',
        unidad_medida: 'saco',
        cantidad_comprada: 60,
        precio_unitario_real: 50,
        subtotal: 0,
      },
    ]

    const renglonesMateriales = [
      {
        proyecto_renglon_id: 'reng-01',
        cantidad_total_requerida: 55,
        cantidad_comprada_actual: 0,
      },
    ]

    const resultado = procesarCompraPorRenglones({ compra, detalles, renglonesMateriales })

    expect(resultado.compra.monto_total).toBe(3000) // 60 * 50
    expect(resultado.compra.id).toMatch(/^compra-/)
    expect(resultado.detalles).toHaveLength(1)
    expect(resultado.detalles[0].subtotal).toBe(3000)

    // Movimiento financiero automático GASTO / MATERIALES
    expect(resultado.movimientoFinanciero.tipo).toBe('GASTO')
    expect(resultado.movimientoFinanciero.categoria).toBe('MATERIALES')
    expect(resultado.movimientoFinanciero.monto).toBe(3000)

    // Sobrecompra: 60 comprados > 55 requeridos -> exceso 5
    expect(resultado.alertasSobrecompra).toHaveLength(1)
    expect(resultado.alertasSobrecompra[0].exceso).toBe(5)
    expect(resultado.alertasSobrecompra[0].requiere_justificacion).toBe(true)
  })

  it('crear movimiento de bodega y validar disponibilidad', () => {
    const movimiento: MovimientoBodega = crearMovimientoBodega({
      proyecto_id: 'proy-01',
      proyecto_renglon_id: 'reng-01',
      insumo_id: 'ins-01',
      tipo_movimiento: 'ENTRADA_COMPRA' as TipoMovimientoBodega,
      cantidad: 50,
      recibido_por: 'Bodeguero',
    })

    expect(movimiento.id).toMatch(/^movbodega-/)
    expect(movimiento.tipo_movimiento).toBe('ENTRADA_COMPRA')
    expect(movimiento.cantidad).toBe(50)

    const disponible = validarDisponibilidadBodega(50, 30)
    expect(disponible.permitido).toBe(true)

    const insuficiente = validarDisponibilidadBodega(30, 50)
    expect(insuficiente.permitido).toBe(false)
    expect(insuficiente.exceso).toBe(20)
  })
})