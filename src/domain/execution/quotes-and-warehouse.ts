/**
 * Dominio de ejecución: cotizaciones, activación de modo ejecución,
 * compras por renglón, bodega y detección de sobrecompras.
 * Implementa reglas de docs/02-especificacion-modulos.md y docs/04-esquema-datos-y-reglas.md.
 */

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
  TipoMovimientoFinanciero,
} from '../entities'

// =========================================================================
// Transición de cotización a ejecución
// =========================================================================

export const puedeTransicionarCotizacion = (
  estadoActual: CotizacionEstado,
  estadoSiguiente: CotizacionEstado,
): boolean => {
  const transicionesValidas: Record<CotizacionEstado, CotizacionEstado[]> = {
    BORRADOR: ['ENVIADA', 'RECHAZADA', 'VENCIDA'],
    ENVIADA: ['APROBADA', 'RECHAZADA', 'VENCIDA'],
    APROBADA: [],
    RECHAZADA: ['BORRADOR'],
    VENCIDA: ['BORRADOR'],
  }
  return transicionesValidas[estadoActual]?.includes(estadoSiguiente) ?? false
}

export interface ResultadoActivacionEjecucion {
  proyecto: Proyecto & { estado: 'EN_EJECUCION' }
  renglonesActivados: ProyectoRenglon[]
  mensaje: string
}

/**
 * Aprueba una cotización y activa el modo ejecución del proyecto.
 * Reglas:
 * 1. Proyecto pasa a EN_EJECUCION
 * 2. Todos los renglones pasan a ACTIVO
 * 3. Presupuesto base queda protegido (edición solo via renglón extra)
 */
export const aprobarCotizacionYActivarEjecucion = (
  cotizacion: Cotizacion,
  proyecto: Proyecto,
  renglones: ProyectoRenglon[],
  fechaAprobacion: string = new Date().toISOString(),
): ResultadoActivacionEjecucion => {
  if (cotizacion.estado !== 'ENVIADA') {
    throw new Error('Solo se pueden aprobar cotizaciones en estado ENVIADA')
  }

  const renglonesActivados = renglones.map((r) => ({
    ...r,
    estado_ejecucion: 'ACTIVO' as const,
    updated_at: fechaAprobacion,
  }))

  return {
    proyecto: {
      ...proyecto,
      estado: 'EN_EJECUCION',
      fecha_inicio_real: proyecto.fecha_inicio_real ?? new Date().toISOString().slice(0, 10),
      updated_at: fechaAprobacion,
    },
    renglonesActivados,
    mensaje: `Modo ejecución activado para el proyecto ${proyecto.codigo_proyecto}. ${renglones.length} renglón(es) activado(s).`,
  }
}

// =========================================================================
// Procesar compra por renglón
// =========================================================================

export interface ProcesarCompraInput {
  compra: Omit<Compra, 'id' | 'created_at' | 'updated_at'>
  detalles: Omit<CompraDetalle, 'id' | 'compra_id' | 'created_at'>[]
  renglonesMateriales: Array<{
    proyecto_renglon_id: string
    cantidad_total_requerida: number
    cantidad_comprada_actual: number
  }>
}

export interface ResultadoProcesarCompra {
  compra: Compra & { id: string; created_at: string; updated_at: string }
  detalles: CompraDetalle[] & { id: string; created_at: string }[]
  alertasSobrecompra: Array<{
    proyecto_renglon_id: string
    cantidad_requerida: number
    cantidad_comprada: number
    exceso: number
    requiere_justificacion: boolean
  }>
  movimientoFinanciero: Omit<MovimientoFinanciero, 'id' | 'created_at'>
}

/**
 * Procesa una compra vinculada a renglones.
 * Detecta sobrecompras y genera alerta con justificación obligatoria.
 * Genera movimiento financiero automático en categoría MATERIALES.
 */
export const procesarCompraPorRenglones = (
  input: ProcesarCompraInput,
  fechaAhora: string = new Date().toISOString(),
): ResultadoProcesarCompra => {
  const { compra, detalles, renglonesMateriales } = input

  const compraId = `compra-${Date.now()}`
  const compraCompleta: Compra & { id: string; created_at: string; updated_at: string } = {
    ...compra,
    id: compraId,
    created_at: fechaAhora,
    updated_at: fechaAhora,
    estado: 'REGISTRADA',
  }

  const detallesCompletos: (CompraDetalle & { id: string; created_at: string })[] =
    detalles.map((d, i) => ({
      ...d,
      id: `det-${compraId}-${i}`,
      compra_id: compraId,
      created_at: fechaAhora,
      subtotal: round2(d.cantidad_comprada * d.precio_unitario_real),
    }))

  const montoTotal = round2(
    detallesCompletos.reduce((sum, d) => sum + d.subtotal, 0),
  )
  compraCompleta.monto_total = montoTotal

  // --- Detección de sobrecompras ---
  const alertasSobrecompra: Array<{
    proyecto_renglon_id: string
    cantidad_requerida: number
    cantidad_comprada: number
    exceso: number
    requiere_justificacion: boolean
  }> = []

  const renglonesMap = new Map(
    renglonesMateriales.map((r) => [r.proyecto_renglon_id, r]),
  )

  for (const detalle of detallesCompletos) {
    const renglonInfo = renglonesMap.get(detalle.proyecto_renglon_id)
    if (!renglonInfo) continue

    const cantidadTotalComprada =
      renglonInfo.cantidad_comprada_actual + detalle.cantidad_comprada
    const exceso = Math.max(
      0,
      cantidadTotalComprada - renglonInfo.cantidad_total_requerida,
    )

    if (exceso > 0) {
      alertasSobrecompra.push({
        proyecto_renglon_id: detalle.proyecto_renglon_id,
        cantidad_requerida: renglonInfo.cantidad_total_requerida,
        cantidad_comprada: cantidadTotalComprada,
        exceso,
        requiere_justificacion: true,
      })
    }
  }

  // --- Movimiento financiero automático ---
  const movimientoFinanciero: Omit<MovimientoFinanciero, 'id' | 'created_at'> = {
    proyecto_id: compra.proyecto_id,
    tipo: 'GASTO',
    categoria: 'MATERIALES',
    referencia_origen_tipo: 'COMPRA',
    referencia_origen_id: compraId,
    concepto: `Compra a ${compra.proveedor} - ${compra.numero_factura_recibo ?? 'S/N'}`,
    numero_documento: compra.numero_factura_recibo,
    fecha: compra.fecha_compra,
    monto: montoTotal,
    metodo_pago: 'TRANSFERENCIA',
  }

  return {
    compra: compraCompleta,
    detalles: detallesCompletos as CompraDetalle[] & { id: string; created_at: string }[],
    alertasSobrecompra,
    movimientoFinanciero,
  }
}

// =========================================================================
// Movimientos de bodega
// =========================================================================

export interface MovimientoBodegaInput {
  proyecto_id: string
  proyecto_renglon_id: string
  insumo_id?: string
  tipo_movimiento: TipoMovimientoBodega
  cantidad: number
  recibido_por?: string
  fecha_movimiento?: string
}

export const crearMovimientoBodega = (
  input: MovimientoBodegaInput,
  fechaAhora: string = new Date().toISOString(),
): MovimientoBodega & { id: string; created_at: string } => {
  const id = `movbodega-${Date.now()}`
  return {
    id,
    proyecto_id: input.proyecto_id,
    proyecto_renglon_id: input.proyecto_renglon_id,
    insumo_id: input.insumo_id,
    tipo_movimiento: input.tipo_movimiento,
    cantidad: input.cantidad,
    recibido_por: input.recibido_por,
    fecha_movimiento: input.fecha_movimiento ?? fechaAhora,
    created_at: fechaAhora,
  }
}

// =========================================================================
// Validación de disponibilidad de bodega (bloqueo de salidas)
// =========================================================================

export interface ValidacionDisponibilidadBodega {
  permitido: boolean
  disponible: number
  solicitado: number
  exceso: number
  mensaje: string
}

export const validarDisponibilidadBodega = (
  disponible: number,
  solicitado: number,
): ValidacionDisponibilidadBodega => {
  const exceso = Math.max(0, solicitado - disponible)
  return {
    permitido: exceso === 0,
    disponible,
    solicitado,
    exceso,
    mensaje:
      exceso > 0
        ? `No hay suficiente existencia en bodega. Disponible: ${disponible.toFixed(4)}, Solicitado: ${solicitado.toFixed(4)}`
        : 'Disponible',
  }
}

// =========================================================================
// Utilidades
// =========================================================================

const round2 = (value: number): number =>
  Math.round(value * 100) / 100
