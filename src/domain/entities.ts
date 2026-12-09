/**
 * Tipos y entidades base del dominio de construcción (Guatemala, GTQ).
 * Fuente única de verdad para la estructura de datos del sistema.
 * Todas las entidades se persisten en Firestore (colecciones remotas) y
 * en localStorage (modo offline-first), con sincronización ordenada.
 */

// =========================================================================
// Moneda y dinero
// =========================================================================
export type CurrencyCode = 'GTQ'
export const DEFAULT_CURRENCY: CurrencyCode = 'GTQ'
export const CURRENCY_SYMBOL = 'Q'

export interface Money {
  amount: number   // GTQ, almacenado con 2 decimales para totales, 4 para unitarios
  currency: CurrencyCode
}

export const toMoney = (amount: number, currency: CurrencyCode = DEFAULT_CURRENCY): Money =>
  ({ amount: Math.round(amount * 100) / 100, currency })

export const formatMoney = (m: Money): string =>
  `Q ${m.amount.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const formatUnitPrice = (m: Money): string =>
  `Q ${m.amount.toLocaleString('es-GT', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`

// =========================================================================
// Catálogos maestros
// =========================================================================
export type DepartmentId = string
export type DepartmentName = string

export interface Department {
  id: DepartmentId
  codigo: string            // ej. GT-01
  nombre: DepartmentName
  region: string
  factor_materiales: number   // NUMERIC(6,4)
  factor_mano_obra: number    // NUMERIC(6,4)
  factor_transporte: number   // NUMERIC(6,4)
}

export type Tipologia = 'RESIDENCIALES' | 'COMERCIALES' | 'INDUSTRIALES' | 'CIVILES' | 'PUBLICOS'

export interface TipologiaInfo {
  value: Tipologia
  label: string
  descripcion: string
}

export const TIPOLOGIAS: TipologiaInfo[] = [
  { value: 'RESIDENCIALES', label: 'Residenciales', descripcion: 'Vivienda unifamiliar, multifamiliar, urbanizaciones' },
  { value: 'COMERCIALES', label: 'Comerciales', descripcion: 'Locales, plazas, oficinas, bodegas comerciales' },
  { value: 'INDUSTRIALES', label: 'Industriales', descripcion: 'Naves industriales, losas de alta resistencia, estructuras metálicas pesadas' },
  { value: 'CIVILES', label: 'Civiles', descripcion: 'Pavimentación, drenajes, muros de contención, pozos, puentes, movimiento de tierras' },
  { value: 'PUBLICOS', label: 'Públicos', descripcion: 'Escuelas, salones comunales, puestos de salud, infraestructura municipal bajo normativa estatal' },
]

// =========================================================================
// Insumos (APU base)
// =========================================================================
export type InsumoTipo = 'MATERIAL' | 'MANO_OBRA' | 'EQUIPO_HERRAMIENTA'

export interface Insumo {
  id: string
  codigo: string
  tipo: InsumoTipo
  nombre: string
  unidad_medida: string
  precio_base_gtq: number     // NUMERIC(14,4)
  porcentaje_desperdicio_default: number  // NUMERIC(5,2)
  created_at: string
  updated_at: string
}

// =========================================================================
// Clientes
// =========================================================================
export type TipoPersona = 'INDIVIDUAL' | 'JURIDICA'

export interface Cliente {
  id: string
  tipo_persona: TipoPersona
  nombre_razon_social: string
  nit?: string
  dpi_representante?: string
  telefono?: string
  correo?: string
  direccion?: string
  created_at: string
}

// =========================================================================
// Proyectos
// =========================================================================
export type ProyectoEstado =
  | 'BORRADOR'
  | 'COTIZADO'
  | 'EN_EJECUCION'
  | 'PAUSADO'
  | 'FINALIZADO'
  | 'CANCELADO'

export interface Proyecto {
  id: string
  codigo_proyecto: string
  cliente_id: string
  departamento_id: DepartmentId
  municipio: string
  direccion_exacta?: string
  coordenadas_gps?: string
  nombre_proyecto: string
  tipologia: Tipologia
  estado: ProyectoEstado
  fecha_inicio_estimada?: string
  fecha_inicio_real?: string
  fecha_fin_estimada?: string
  porcentaje_indirectos: number   // NUMERIC(5,2)
  porcentaje_utilidad: number     // NUMERIC(5,2)
  porcentaje_imprevistos: number  // NUMERIC(5,2)
  porcentaje_impuestos: number    // NUMERIC(5,2)
  created_at: string
  updated_at: string
}

// =========================================================================
// Presupuestos y renglones
// =========================================================================
export type PresupuestoEstado = 'EN_EDICION' | 'APROBADO_INTERNO' | 'VINCULADO_COTIZACION'

export interface Presupuesto {
  id: string
  proyecto_id: string
  version: number
  estado: PresupuestoEstado
  costo_directo_total: number      // NUMERIC(14,2)
  monto_indirectos: number         // NUMERIC(14,2)
  monto_utilidad: number           // NUMERIC(14,2)
  monto_imprevistos: number        // NUMERIC(14,2)
  monto_impuestos: number          // NUMERIC(14,2)
  precio_venta_total: number       // NUMERIC(14,2)
  duracion_total_dias_habiles: number
  created_at: string
  updated_at: string
}

export type EstadoEjecucionRenglon = 'PENDIENTE' | 'ACTIVO' | 'EN_PROCESO' | 'COMPLETADO'

export interface ProyectoRenglon {
  id: string
  presupuesto_id: string
  proyecto_id: string
  orden_cronologico: number
  fase_constructiva: string
  nombre: string
  unidad_medida: string
  cantidad_presupuestada: number   // NUMERIC(14,4)
  cuadrillas_asignadas: number
  rendimiento_mo_diario: number    // NUMERIC(12,4)
  dias_estimados: number
  pu_materiales: number            // NUMERIC(14,4)
  pu_mano_obra: number             // NUMERIC(14,4)
  pu_equipo: number                // NUMERIC(14,4)
  precio_unitario_directo: number  // NUMERIC(14,4)
  precio_unitario_venta: number    // NUMERIC(14,4)
  subtotal_directo: number         // NUMERIC(14,2)
  subtotal_venta: number           // NUMERIC(14,2)
  estado_ejecucion: EstadoEjecucionRenglon
  porcentaje_avance_fisico: number // NUMERIC(5,2)
  es_renglon_extra: boolean
  created_at: string
  updated_at: string
}

// =========================================================================
// Materiales por renglón (explosión APU)
// =========================================================================
export interface ProyectoRenglonMaterial {
  id: string
  proyecto_renglon_id: string
  insumo_id: string
  cantidad_teorica: number        // NUMERIC(14,4)
  porcentaje_desperdicio: number  // NUMERIC(5,2)
  cantidad_total_requerida: number // NUMERIC(14,4) - incluye desperdicio
  cantidad_comprada: number       // NUMERIC(14,4), default 0
  cantidad_despachada_obra: number // NUMERIC(14,4), default 0
  precio_unitario_presupuestado: number // NUMERIC(14,4)
  created_at: string
  updated_at: string
}

// =========================================================================
// Cotizaciones
// =========================================================================
export type CotizacionEstado = 'BORRADOR' | 'ENVIADA' | 'APROBADA' | 'RECHAZADA' | 'VENCIDA'

export interface Cotizacion {
  id: string
  numero_cotizacion: string
  proyecto_id: string
  presupuesto_id: string
  cliente_id: string
  fecha_emision: string
  dias_validez: number           // default 15
  condiciones_pago?: string
  notas_alcance?: string
  estado: CotizacionEstado
  fecha_aprobacion?: string
  created_at: string
  updated_at: string
}

// =========================================================================
// Compras y bodega
// =========================================================================
export type CompraEstado = 'REGISTRADA' | 'RECIBIDA_BODEGA' | 'ANULADA'

export interface Compra {
  id: string
  proyecto_id: string
  proveedor: string
  numero_factura_recibo?: string
  fecha_compra: string
  monto_total: number              // NUMERIC(14,2)
  comprobante_url?: string
  estado: CompraEstado
  created_at: string
  updated_at: string
}

export interface CompraDetalle {
  id: string
  compra_id: string
  proyecto_renglon_id: string
  insumo_id?: string
  descripcion_item: string
  unidad_medida: string
  cantidad_comprada: number        // NUMERIC(14,4)
  precio_unitario_real: number     // NUMERIC(14,4)
  subtotal: number                 // NUMERIC(14,2)
  created_at: string
}

export type TipoMovimientoBodega =
  | 'ENTRADA_COMPRA'
  | 'SALIDA_A_OBRA'
  | 'DEVOLUCION_BODEGA'
  | 'AJUSTE_INVENTARIO'

export interface MovimientoBodega {
  id: string
  proyecto_id: string
  proyecto_renglon_id: string
  insumo_id?: string
  tipo_movimiento: TipoMovimientoBodega
  cantidad: number                 // NUMERIC(14,4)
  recibido_por?: string
  fecha_movimiento: string         // TIMESTAMP
  created_at: string
}

// =========================================================================
// Finanzas
// =========================================================================
export type TipoMovimientoFinanciero = 'INGRESO' | 'GASTO'

export type CategoriaFinancieraGasto =
  | 'MATERIALES'
  | 'EQUIPO_Y_HERRAMIENTAS'
  | 'SUBCONTRATOS'
  | 'GASTOS_PROPIOS'
  | 'COMBUSTIBLE'
  | 'GASTOS_DIRECTOS'
  | 'IMPREVISTOS'
  | 'PLANILLAS_MANO_OBRA'

export type SubcategoriaSubcontrato = 'MAQUINARIA' | 'ANDAMIAJE' | 'PARALES_TELESCOPICOS' | 'MADERA' | 'OTRO_SUBCONTRATO'

export type CategoriaFinancieraIngreso =
  | 'DISENO'
  | 'MEDICION_TERRENOS'
  | 'PLANIFICACION'
  | 'SUPERVISION'
  | 'ANTICIPOS_Y_AVANCES_OBRA'
  | 'OTROS_INGRESOS'

export type TipoMetodoPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'CHEQUE' | 'TARJETA'

export interface MovimientoFinanciero {
  id: string
  proyecto_id: string
  tipo: TipoMovimientoFinanciero
  categoria: CategoriaFinancieraGasto | CategoriaFinancieraIngreso
  subcategoria?: SubcategoriaSubcontrato | string
  referencia_origen_tipo?: 'COMPRA' | 'PLANILLA' | 'MANUAL' | 'COTIZACION'
  referencia_origen_id?: string
  proyecto_renglon_id?: string
  concepto: string
  numero_documento?: string
  fecha: string                    // DATE
  monto: number                    // NUMERIC(14,2)
  metodo_pago?: TipoMetodoPago
  comprobante_url?: string
  created_at: string
}

// =========================================================================
// RRHH
// =========================================================================
export interface Personal {
  id: string
  nombres: string
  apellidos: string
  dpi: string                      // UNIQUE
  nit?: string
  telefono?: string
  direccion?: string
  contacto_emergencia_nombre?: string
  contacto_emergencia_telefono?: string
  especialidad_puesto: string
  salario_diario_base: number      // NUMERIC(12,2)
  cuenta_bancaria?: string
  estado: 'ACTIVO' | 'INACTIVO' | 'LISTA_NEGRA'
  created_at: string
  updated_at: string
}

export interface PlantillaContrato {
  id: string
  nombre_plantilla: string
  cuerpo_html_markdown: string
  activa: boolean
  created_at: string
}

export type EstadoContrato = 'VIGENTE' | 'FINALIZADO' | 'RESCINDIDO'

export interface ContratoPersonal {
  id: string
  codigo_contrato: string          // UNIQUE
  personal_id: string
  proyecto_id: string
  plantilla_contrato_id?: string
  puesto_asignado: string
  salario_diario_pactado: number   // NUMERIC(12,2)
  bonificacion_diaria: number      // default 0
  fecha_inicio: string             // DATE
  fecha_fin_estimada?: string      // DATE
  documento_generado_url?: string
  estado: EstadoContrato
  created_at: string
  updated_at: string
}

export type EstadoAsistencia = 'PRESENTE' | 'MEDIO_DIA' | 'AUSENTE' | 'PERMISO_GOCE' | 'SUSPENDIDO'

export interface AsistenciaDiaria {
  id: string
  proyecto_id: string
  contrato_id: string
  personal_id: string
  proyecto_renglon_id?: string
  fecha: string                    // DATE
  estado_asistencia: EstadoAsistencia
  horas_ordinarias: number         // NUMERIC(4,2), default 8.00
  horas_extra: number              // NUMERIC(4,2), default 0.00
  observaciones?: string
  created_at: string
  updated_at: string
}

// =========================================================================
// Planillas
// =========================================================================
export type TipoPeriodoPlanilla = 'SEMANAL' | 'QUINCENAL' | 'MENSUAL'

export type EstadoPlanilla = 'BORRADOR' | 'APROBADA' | 'PAGADA'

export interface Planilla {
  id: string
  proyecto_id: string
  periodo_inicio: string           // DATE
  periodo_fin: string              // DATE
  tipo_periodo: TipoPeriodoPlanilla
  total_devengado: number          // NUMERIC(14,2)
  total_deducciones: number        // NUMERIC(14,2)
  total_liquido_pagar: number      // NUMERIC(14,2)
  estado: EstadoPlanilla
  created_at: string
  updated_at: string
}

export interface PlanillaDetalle {
  id: string
  planilla_id: string
  personal_id: string
  contrato_id: string
  dias_trabajados: number          // NUMERIC(5,2)
  monto_ordinario: number          // NUMERIC(12,2)
  monto_horas_extra: number        // NUMERIC(12,2)
  bonificaciones: number           // NUMERIC(12,2)
  deducciones_anticipos: number    // NUMERIC(12,2)
  liquido_recibir: number          // NUMERIC(12,2)
  created_at: string
}

// =========================================================================
// Cola offline (sync-queue)
// =========================================================================
export type TipoOperacionOffline =
  | 'ASISTENCIA_DIARIA'
  | 'COMPRA_RENGLON'
  | 'MOVIMIENTO_FINANCIERO'
  | 'MOVIMIENTO_BODEGA'
  | 'PROYECTO'
  | 'PRESUPUESTO'
  | 'COTIZACION'
  | 'PLANILLA'
  | 'PERSONAL'
  | 'CONTRATO'

export type EstadoSincronizacion = 'PENDIENTE_SYNC' | 'SINCRONIZADO' | 'ERROR_SYNC'

export interface OperacionOffline {
  id: string
  tipo_operacion: TipoOperacionOffline
  entidad_id: string
  entidad_tipo: string
  accion: 'CREATE' | 'UPDATE' | 'DELETE'
  payload: Record<string, unknown>
  estado: EstadoSincronizacion
  reintentos: number
  error_ultimo?: string
  creado_en: string
  sincronizado_en?: string
}

// =========================================================================
// Resultado de cálculos de dominio
// =========================================================================
export interface ResultadoCalculoAPU {
  proyecto_id: string
  presupuesto_id: string
  renglones: Array<{
    proyecto_renglon_id: string
    orden_cronologico: number
    fase_constructiva: string
    nombre: string
    unidad_medida: string
    cantidad_presupuestada: number
    cuadrillas_asignadas: number
    rendimiento_mo_diario: number
    dias_estimados: number
    pu_materiales: number          // 4 decimales
    pu_mano_obra: number           // 4 decimales
    pu_equipo: number              // 4 decimales
    precio_unitario_directo: number // 4 decimales
    precio_unitario_venta: number   // 4 decimales
    subtotal_directo: number        // 2 decimales
    subtotal_venta: number          // 2 decimales
    materiales: Array<{
      insumo_id: string
      insumo_nombre: string
      cantidad_teorica: number      // 4 decimales
      porcentaje_desperdicio: number
      cantidad_total_requerida: number // 4 decimales
      precio_unitario_presupuestado: number // 4 decimales
      subtotal_material: number     // 2 decimales
    }>
  }>
  costo_directo_total: number      // 2 decimales
  monto_indirectos: number         // 2 decimales
  monto_utilidad: number           // 2 decimales
  monto_imprevistos: number        // 2 decimales
  base_imponible: number           // 2 decimales
  monto_impuestos: number          // 2 decimales
  precio_venta_total: number       // 2 decimales
  duracion_total_dias_habiles: number
}

export interface ResultadoBalanceProyecto {
  proyecto_id: string
  total_ingresos: number           // 2 decimales
  total_gastos: number             // 2 decimales
  balance_neto: number             // 2 decimales
  por_categoria: Record<string, { ingresos: number; gastos: number; neto: number }>
  por_renglon: Record<string, { comprado: number; despachado: number; requerido: number }>
  estado_ejecucion_porcentual: number
}

export interface ResultadoPlanilla {
  planilla_id: string
  proyecto_id: string
  periodo_inicio: string
  periodo_fin: string
  tipo_periodo: TipoPeriodoPlanilla
  total_devengado: number          // 2 decimales
  total_deducciones: number        // 2 decimales
  total_liquido_pagar: number      // 2 decimales
  detalles: Array<{
    personal_id: string
    nombre_completo: string
    puesto_asignado: string
    dias_trabajados: number        // 2 decimales
    monto_ordinario: number        // 2 decimales
    monto_horas_extra: number      // 2 decimales
    bonificaciones: number         // 2 decimales
    deducciones_anticipos: number  // 2 decimales
    liquido_recibir: number        // 2 decimales
  }>
}

// =========================================================================
// Cronograma (FASE6)
// =========================================================================

export type EstadoTareaCronograma = 'PROGRAMADA' | 'EN_PROCESO' | 'COMPLETADA' | 'ATRASADA'

export interface CronogramaTarea {
  id: string
  proyecto_id: string
  proyecto_renglon_id?: string
  tarea: string
  descripcion?: string
  fecha_inicio_programada: string   // DATE
  fecha_fin_programada: string      // DATE
  fecha_inicio_real?: string        // DATE
  fecha_fin_real?: string           // DATE
  duracion_dias_programada: number  // días hábiles
  duracion_dias_real?: number       // días hábiles
  estado: EstadoTareaCronograma
  porcentaje_avance: number         // 0-100, 2 decimales
  responsable?: string
  dependencias?: string[]           // IDs de tareas previas
  creado_en: string
  actualizado_en: string
}

// =========================================================================
// Bitácora de campo (FASE8)
// =========================================================================

export type TipoIncidencia = 'SEGURIDAD' | 'CALIDAD' | 'AMBIENTAL' | 'LOGISTICA' | 'OTRO'

export interface BitacoraFoto {
  id: string
  proyecto_id: string
  proyecto_renglon_id?: string
  descripcion: string
  url_foto: string
  fecha_foto: string
  tomado_por?: string
  creado_en: string
}

export interface BitacoraClima {
  id: string
  proyecto_id: string
  fecha: string
  temperatura_max: number   // grados Celsius
  temperatura_min: number   // grados Celsius
  precipitacion_mm: number  // milímetros
  condicion: string         // soleado, nublado, lluvioso, etc.
  viento_kmh?: number
  observaciones?: string
  creado_en: string
}

export interface BitacoraIncidencia {
  id: string
  proyecto_id: string
  proyecto_renglon_id?: string
  tipo: TipoIncidencia
  descripcion: string
  fecha: string
  reportado_por?: string
  estado: 'ABIERTA' | 'EN_PROCESO' | 'RESUELDA' | 'CERRADA'
  prioridad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'
  creado_en: string
  actualizado_en: string
}

export interface MaquinaHoras {
  id: string
  proyecto_id: string
  equipo: string
  fecha: string
  horas_maquina: number     // horas de operación
  operador?: string
  combustible_galones?: number
  creado_en: string
}

export interface CombustibleRegistro {
  id: string
  proyecto_id: string
  equipo?: string
  fecha: string
  tipo_combustible: string  // diesel, gasolina, etc.
  galones: number
  precio_por_galon: number  // GTQ, 4 decimales
  costo_total: number       // GTQ, 2 decimales
  kilometraje?: number
  creado_en: string
}

export interface MantenimientoMaquinaria {
  id: string
  proyecto_id: string
  equipo: string
  tipo_mantenimiento: string // preventivo, correctivo
  fecha: string
  descripcion: string
  costo: number             // GTQ, 2 decimales
  proximo_mantenimiento?: string
  realizado_por?: string
  creado_en: string
}

// =========================================================================
// Estimaciones, anticipos, retenciones y saldo por cobrar (FASE9)
// =========================================================================

export type EstadoEstimacion = 'BORRADOR' | 'ENVIADA' | 'APROBADA' | 'PAGADA' | 'RECHAZADA'

export interface EstimacionPeriodica {
  id: string
  proyecto_id: string
  numero_estimacion: string
  periodo_inicio: string   // DATE
  periodo_fin: string      // DATE
  fecha_emision: string    // DATE
  monto_estimado: number   // GTQ, 2 decimales
  monto_anticipo: number   // GTQ, 2 decimales
  monto_retencion: number  // GTQ, 2 decimales
  monto_neto_pagar: number // GTQ, 2 decimales
  estado: EstadoEstimacion
  fecha_aprobacion?: string
  fecha_pago?: string
  observaciones?: string
  creado_en: string
  actualizado_en: string
}

export interface DetalleEstimacion {
  id: string
  estimacion_id: string
  proyecto_renglon_id: string
  cantidad_ejecutada: number   // NUMERIC(14,4)
  cantidad_presupuestada: number // NUMERIC(14,4)
  precio_unitario: number      // NUMERIC(14,4)
  subtotal: number             // NUMERIC(14,2)
  observaciones?: string
  creado_en: string
}

export type TipoAnticipo = 'ANTICIPO_MOVILIZACION' | 'ANTICIPO_MATERIALES' | 'ANTICIPO_EQUIPO'

export interface Anticipo {
  id: string
  proyecto_id: string
  tipo: TipoAnticipo
  monto: number           // GTQ, 2 decimales
  fecha: string           // DATE
  numero_documento?: string
  descripcion?: string
  estado: 'ACTIVO' | 'AMORTIZADO' | 'ANULADO'
  creado_en: string
}

export type TipoRetencion = 'RETENCION_GARANTIA' | 'RETENCION_IMPUESTOS' | 'RETENCION_OTROS'

export interface Retencion {
  id: string
  proyecto_id: string
  tipo: TipoRetencion
  monto: number           // GTQ, 2 decimales
  fecha: string           // DATE
  numero_documento?: string
  descripcion?: string
  estado: 'ACTIVA' | 'LIBERADA' | 'ANULADA'
  creado_en: string
}

export interface SaldoPorCobrar {
  id: string
  proyecto_id: string
  estimacion_id?: string
  monto_facturado: number   // GTQ, 2 decimales
  monto_pagado: number      // GTQ, 2 decimales
  saldo_pendiente: number   // GTQ, 2 decimales
  fecha_vencimiento?: string // DATE
  estado: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO'
  creado_en: string
  actualizado_en: string
}
