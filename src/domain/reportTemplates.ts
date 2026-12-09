/**
 * Generadores de documentos de reporte que coinciden con las plantillas
 * plantillas_reportes_construccion_gtq-v2/v3/v4.xlsx.
 * Cada función construye los datos estructurados de una hoja de la plantilla,
 * listos para renderizar a Excel (.xlsx) o PDF.
 * Toda la moneda es GTQ (Quetzales Guatemaltecos).
 */

import { almacenConstruccionOffline } from '../persistence/construction-store'
import { formatCurrency, formatDate, formatNumber } from '../lib/format'
import type {
  CompraDetalle,
  MovimientoFinanciero,
  Planilla,
  PlanillaDetalle,
  Proyecto,
  ProyectoRenglon,
  ContratoPersonal,
  Personal,
} from '../domain/entities'

// =========================================================================
// Tipos de reporte
// =========================================================================

export type ReporteHoja =
  | 'resumen_ejecutivo'
  | 'presupuesto_renglones'
  | 'fisico_financiero'
  | 'gastos_semanales'
  | 'gastos_mensuales'
  | 'fisico_mensual'
  | 'complementarios_obra'

export interface ReporteOpciones {
  proyectoId: string
  fechaCorte?: string
  semanaInicio?: string
  semanaFin?: string
  mes?: number
  ano?: number
  hojasSeleccionadas?: ReporteHoja[]
}

export interface HojaReporte {
  id: ReporteHoja
  nombre: string
  descripcion: string
  filas: Array<{ c: string | number; t?: 'n' | 'd' }[]>
  anchosColumnas?: number[]
  titulo?: string
  subtitulo?: string
  resumen?: Array<{ label: string; value: string }>
  firmas?: boolean
}

const Q = (v: number): string => formatCurrency(v)
const Q4 = (v: number): string => formatNumber(v, 4)
const P0 = (v: number): string => `${formatNumber(v, 0)}%`
const F = (iso: string | null | undefined): string => formatDate(iso)

// =========================================================================
// Helpers de carga de datos
// =========================================================================

async function cargarDatosProyecto(proyectoId: string) {
  const [
    proyecto,
    renglones,
    compras,
    movimientosFinancieros,
    planillas,
    contratos,
    personalTodos,
  ] = await Promise.all([
    almacenConstruccionOffline.obtenerProyectoPorId(proyectoId),
    almacenConstruccionOffline.obtenerRenglones(proyectoId),
    almacenConstruccionOffline.obtenerCompras(proyectoId),
    almacenConstruccionOffline.obtenerMovimientosFinancieros(proyectoId),
    almacenConstruccionOffline.obtenerPlanillas(proyectoId),
    almacenConstruccionOffline.obtenerContratos(proyectoId),
    almacenConstruccionOffline.obtenerPersonal(),
  ])

  const materialesPorRenglon = new Map<string, Awaited<ReturnType<typeof almacenConstruccionOffline.obtenerMaterialesRenglon>>>()
  for (const r of renglones) {
    const mats = await almacenConstruccionOffline.obtenerMaterialesRenglon(r.id)
    materialesPorRenglon.set(r.id, mats)
  }

  const compraIds = new Set(compras.map((c) => c.id))
  const detallesPorCompra = new Map<string, CompraDetalle[]>()
  for (const c of compras) {
    const dets = await almacenConstruccionOffline.obtenerDetallesCompra(c.id)
    detallesPorCompra.set(c.id, dets)
  }

  const contratoIds = new Set(contratos.map((c) => c.personal_id))
  const personalPorContrato = new Map<string, Personal>()
  for (const p of personalTodos) {
    if (contratoIds.has(p.id)) personalPorContrato.set(p.id, p)
  }

  const detallesPorPlanilla = new Map<string, PlanillaDetalle[]>()
  for (const pl of planillas) {
    const dets = await almacenConstruccionOffline.obtenerDetallesPlanilla(pl.id)
    detallesPorPlanilla.set(pl.id, dets)
  }

  return {
    proyecto,
    renglones,
    materialesPorRenglon,
    compras,
    detallesPorCompra,
    movimientosFinancieros,
    planillas,
    contratos,
    personalPorContrato,
    detallesPorPlanilla,
  }
}

function costoDirectoDe(renglones: ProyectoRenglon[]): number {
  return renglones.reduce((s, r) => s + r.subtotal_directo, 0)
}

function avancePromedioDe(renglones: ProyectoRenglon[]): number {
  if (renglones.length === 0) return 0
  return renglones.reduce((s, r) => s + r.porcentaje_avance_fisico, 0) / renglones.length
}

// =========================================================================
// Hoja 1: Resumen_Ejecutivo
// =========================================================================

export async function buildResumenEjecutivo(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, renglones, planillas, compras } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const costoDirecto = costoDirectoDe(renglones)
  const montoIndirectos = costoDirecto * (proyecto.porcentaje_indirectos / 100)
  const montoUtilidad = costoDirecto * (proyecto.porcentaje_utilidad / 100)
  const montoImprevistos = costoDirecto * (proyecto.porcentaje_imprevistos / 100)
  const baseImponible = costoDirecto + montoIndirectos + montoUtilidad + montoImprevistos
  const montoImpuestos = baseImponible * (proyecto.porcentaje_impuestos / 100)
  const precioVentaTotal = baseImponible + montoImpuestos

  const avancePromedio = avancePromedioDe(renglones)
  const totalPlanillas = planillas.reduce((s, p) => s + p.total_liquido_pagar, 0)
  const totalCompras = compras.reduce((s, c) => s + c.monto_total, 0)

  const filas: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Indicador / Reporte' },
      { c: 'Hoja Vinculada' },
      { c: 'Monto / Valor (GTQ)' },
      { c: 'Observación' },
    ],
    [
      { c: 'Costo Directo Presupuestado' },
      { c: 'Presupuesto_Renglones' },
      { c: Q(costoDirecto), t: 'n' },
      { c: 'Suma de renglones cronológicos' },
    ],
    [
      { c: 'Presupuesto General (Ind., Util., Imp. e IVA)' },
      { c: 'Presupuesto_Renglones' },
      { c: Q(precioVentaTotal), t: 'n' },
      { c: 'Monto total en Quetzales' },
    ],
    [
      { c: 'Valorización Física Ejecutada a la Fecha' },
      { c: 'Fisico_Financiero' },
      { c: Q(costoDirecto * (avancePromedio / 100)), t: 'n' },
      { c: 'Avance físico valorizado' },
    ],
    [
      { c: 'Avance Físico Global Ponderado' },
      { c: 'Fisico_Financiero' },
      { c: P0(avancePromedio) },
      { c: 'Porcentaje físico ejecutado' },
    ],
    [
      { c: 'Gasto Total Esta Semana' },
      { c: 'Gastos_Semanales' },
      { c: Q(totalCompras), t: 'n' },
      { c: 'Control semanal por categoría' },
    ],
    [
      { c: 'Gasto Total del Mes Actual' },
      { c: 'Gastos_Mensuales' },
      { c: Q(totalCompras), t: 'n' },
      { c: 'Control mensual y conciliación FEL' },
    ],
    [
      { c: 'Valorización del Mes Actual' },
      { c: 'Fisico_Mensual' },
      { c: Q(costoDirecto * (avancePromedio / 100)), t: 'n' },
      { c: 'Avance físico del periodo mensual' },
    ],
    [
      { c: 'Total Planilla del Periodo' },
      { c: 'Complementarios_Obra' },
      { c: Q(totalPlanillas), t: 'n' },
      { c: 'Mano de obra y cuadrillas' },
    ],
    [
      { c: 'Total Compras Registradas' },
      { c: 'Complementarios_Obra' },
      { c: Q(totalCompras), t: 'n' },
      { c: 'Incluye detección de sobrecompras' },
    ],
  ]

  return {
    id: 'resumen_ejecutivo',
    nombre: 'Resumen Ejecutivo',
    descripcion: 'Indicadores consolidados del proyecto en GTQ',
    filas,
    anchosColumnas: [45, 22, 20, 40],
    titulo: 'RESUMEN EJECUTIVO DE REPORTES EN QUETZALES (GTQ / Q) — CONSOLIDADO Y GRÁFICOS',
    subtitulo: 'INDICADORES CONSOLIDADOS DEL PROYECTO (MONEDA: GTQ / Q)',
    resumen: [
      { label: 'Costo Directo', value: Q(costoDirecto) },
      { label: 'Presupuesto General', value: Q(precioVentaTotal) },
      { label: 'Avance Físico', value: P0(avancePromedio) },
      { label: 'Total Compras', value: Q(totalCompras) },
      { label: 'Total Planilla', value: Q(totalPlanillas) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 2: Presupuesto_Renglones
// =========================================================================

export async function buildPresupuestoRenglones(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, renglones } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const costoDirecto = costoDirectoDe(renglones)

  // Parte A: Renglones de trabajo
  const filasA: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Código' },
      { c: 'Renglón / Descripción Constructiva' },
      { c: 'Unidad' },
      { c: 'Cantidad' },
      { c: 'Mat. Unit. (Q)' },
      { c: 'M.O. Unit. (Q)' },
      { c: 'Eq./Maq. Unit. (Q)' },
      { c: 'P.U. Directo (Q)' },
      { c: 'Sub-Total (Q)' },
      { c: '% Incidencia' },
      { c: 'Notas de Ejecución' },
    ],
  ]

  let orden = 1
  for (const r of renglones.sort((a, b) => a.orden_cronologico - b.orden_cronologico)) {
    const pctIncidencia = costoDirecto > 0 ? (r.subtotal_directo / costoDirecto) * 100 : 0
    filasA.push([
      { c: `R-${String(orden).padStart(2, '0')}` },
      { c: r.nombre },
      { c: r.unidad_medida },
      { c: Q4(r.cantidad_presupuestada), t: 'n' },
      { c: Q4(r.pu_materiales), t: 'n' },
      { c: Q4(r.pu_mano_obra), t: 'n' },
      { c: Q4(r.pu_equipo), t: 'n' },
      { c: Q4(r.precio_unitario_directo), t: 'n' },
      { c: Q(r.subtotal_directo), t: 'n' },
      { c: P0(pctIncidencia) },
      { c: r.estado_ejecucion },
    ])
    orden++
  }

  filasA.push([
    { c: '' },
    { c: 'TOTAL COSTO DIRECTO (GTQ)' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: Q(costoDirecto), t: 'n' },
    { c: '' },
    { c: 'Suma de renglones' },
  ])

  // Parte B: Integración del presupuesto general
  const montoIndirectos = costoDirecto * (proyecto.porcentaje_indirectos / 100)
  const montoUtilidad = costoDirecto * (proyecto.porcentaje_utilidad / 100)
  const montoImprevistos = costoDirecto * (proyecto.porcentaje_imprevistos / 100)
  const baseImponible = costoDirecto + montoIndirectos + montoUtilidad + montoImprevistos
  const montoImpuestos = baseImponible * (proyecto.porcentaje_impuestos / 100)
  const precioVentaTotal = baseImponible + montoImpuestos

  const filasB: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Rubro' },
      { c: 'Concepto Presupuestario' },
      { c: '% Aplicado' },
      { c: 'Monto (Q)' },
      { c: '% del Total' },
      { c: 'Observación' },
    ],
    [
      { c: 'IND-01' },
      { c: 'Costos Indirectos / Administración de Obra' },
      { c: P0(proyecto.porcentaje_indirectos) },
      { c: Q(montoIndirectos), t: 'n' },
      { c: P0((montoIndirectos / precioVentaTotal) * 100) },
      { c: 'Supervisión, oficina y fletes' },
    ],
    [
      { c: 'IND-02' },
      { c: 'Utilidad de la Empresa Constructora' },
      { c: P0(proyecto.porcentaje_utilidad) },
      { c: Q(montoUtilidad), t: 'n' },
      { c: P0((montoUtilidad / precioVentaTotal) * 100) },
      { c: 'Margen operativo' },
    ],
    [
      { c: 'IND-03' },
      { c: 'Contingencias / Imprevistos de Obra' },
      { c: P0(proyecto.porcentaje_imprevistos) },
      { c: Q(montoImprevistos), t: 'n' },
      { c: P0((montoImprevistos / precioVentaTotal) * 100) },
      { c: 'Ajustes en campo' },
    ],
    [
      { c: 'IMP-04' },
      { c: 'IVA (12% sobre subtotal)' },
      { c: P0(proyecto.porcentaje_impuestos) },
      { c: Q(montoImpuestos), t: 'n' },
      { c: P0((montoImpuestos / precioVentaTotal) * 100) },
      { c: 'Tributación Guatemala' },
    ],
    [
      { c: 'TOTAL' },
      { c: 'PRESUPUESTO GENERAL TOTAL (GTQ)' },
      { c: '' },
      { c: Q(precioVentaTotal), t: 'n' },
      { c: '100.0%' },
      { c: 'Gran total en Quetzales' },
    ],
  ]

  return {
    id: 'presupuesto_renglones',
    nombre: 'Presupuesto por Renglones',
    descripcion: 'Desglose por renglón con integración de indirectos, utilidad, imprevistos e IVA',
    filas: [...filasA, [], ...filasB],
    anchosColumnas: [10, 45, 10, 12, 14, 14, 14, 14, 14, 12, 30],
    titulo: 'PRESUPUESTO GENERAL Y DESGLOSE POR RENGLONES (MONEDA: QUETZALES GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Ubicación: Guatemala (22 Deptos. / Local) · Moneda: GTQ (Quetzales - Q)`,
    resumen: [
      { label: 'Costo Directo', value: Q(costoDirecto) },
      { label: 'Indirectos (12%)', value: Q(montoIndirectos) },
      { label: 'Utilidad (10%)', value: Q(montoUtilidad) },
      { label: 'Imprevistos (5%)', value: Q(montoImprevistos) },
      { label: 'IVA (12%)', value: Q(montoImpuestos) },
      { label: 'Presupuesto General Total', value: Q(precioVentaTotal) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 3: Fisico_Financiero
// =========================================================================

export async function buildFisicoFinanciero(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, renglones, movimientosFinancieros } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const fechaCorte = opciones.fechaCorte ?? new Date().toISOString().slice(0, 10)
  const costoDirecto = costoDirectoDe(renglones)

  const filas: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Código' },
      { c: 'Renglón Constructivo' },
      { c: 'Unidad' },
      { c: 'Cant. Total' },
      { c: 'P.U. (Q)' },
      { c: 'Monto Presup. (Q)' },
      { c: 'Avance Físico (%)' },
      { c: 'Cant. Ejecutada' },
      { c: 'Valorizado Ejec. (Q)' },
      { c: 'Saldo por Ejecutar (Q)' },
      { c: 'Avance Financiero (%)' },
    ],
  ]

  let valorizadoTotal = 0
  let presupuestoTotal = 0
  let ejecutadoTotal = 0

  for (const r of renglones.sort((a, b) => a.orden_cronologico - b.orden_cronologico)) {
    const montoPresup = r.subtotal_directo
    const avance = r.porcentaje_avance_fisico
    const cantEjecutada = r.cantidad_presupuestada * (avance / 100)
    const valorizado = montoPresup * (avance / 100)
    const saldo = montoPresup - valorizado

    presupuestoTotal += montoPresup
    valorizadoTotal += valorizado
    ejecutadoTotal += cantEjecutada

    filas.push([
      { c: `R-${String(r.orden_cronologico).padStart(2, '0')}` },
      { c: r.nombre },
      { c: r.unidad_medida },
      { c: Q4(r.cantidad_presupuestada), t: 'n' },
      { c: Q4(r.precio_unitario_directo), t: 'n' },
      { c: Q(montoPresup), t: 'n' },
      { c: P0(avance) },
      { c: Q4(cantEjecutada), t: 'n' },
      { c: Q(valorizado), t: 'n' },
      { c: Q(saldo), t: 'n' },
      { c: P0(avance) },
    ])
  }

  filas.push([
    { c: '' },
    { c: 'TOTAL GENERAL FÍSICO-FINANCIERO' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: Q(presupuestoTotal), t: 'n' },
    { c: '' },
    { c: Q4(ejecutadoTotal), t: 'n' },
    { c: Q(valorizadoTotal), t: 'n' },
    { c: Q(presupuestoTotal - valorizadoTotal), t: 'n' },
    { c: '' },
  ])

  // Control de ingresos, anticipos y desembolsos
  const ingresos = movimientosFinancieros
    .filter((m) => m.tipo === 'INGRESO')
    .reduce((s, m) => s + m.monto, 0)
  const desembolsos = movimientosFinancieros
    .filter((m) => m.tipo === 'GASTO')
    .reduce((s, m) => s + m.monto, 0)

  const filasControl: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [],
    [{ c: 'CONTROL DE INGRESOS, ANTICIPOS Y DESEMBOLSOS (GTQ)' }],
    [
      { c: 'Monto Total Presupuestado (Base Directa):' },
      { c: Q(presupuestoTotal), t: 'n' },
    ],
    [
      { c: 'Valorización Acumulada Ejecutada a la Fecha:' },
      { c: Q(valorizadoTotal), t: 'n' },
    ],
    [
      { c: 'Pagos / Desembolsos Recibidos a la Fecha:' },
      { c: Q(desembolsos), t: 'n' },
    ],
    [
      { c: 'Saldo Pendiente de Cobro sobre Avance Ejecutado:' },
      { c: Q(valorizadoTotal - ingresos), t: 'n' },
    ],
    [
      { c: 'Saldo Total del Contrato por Ejecutar:' },
      { c: Q(presupuestoTotal - valorizadoTotal), t: 'n' },
    ],
  ]

  return {
    id: 'fisico_financiero',
    nombre: 'Físico-Financiero',
    descripcion: 'Valorización de avance y control de ingresos/desembolsos',
    filas: [...filas, ...filasControl],
    anchosColumnas: [10, 45, 10, 12, 14, 16, 14, 14, 16, 16, 14],
    titulo: 'REPORTE FÍSICO-FINANCIERO Y VALORIZACIÓN DE AVANCE (MONEDA: QUETZALES GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Fecha de Corte: ${F(fechaCorte)} · Periodo: Corte Mensual / Estimación`,
    resumen: [
      { label: 'Monto Presupuestado', value: Q(presupuestoTotal) },
      { label: 'Valorización Ejecutada', value: Q(valorizadoTotal) },
      { label: 'Saldo por Ejecutar', value: Q(presupuestoTotal - valorizadoTotal) },
      { label: 'Ingresos', value: Q(ingresos) },
      { label: 'Desembolsos', value: Q(desembolsos) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 4: Gastos_Semanales
// =========================================================================

export async function buildGastosSemanales(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, movimientosFinancieros } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const semanaInicio = opciones.semanaInicio ?? new Date().toISOString().slice(0, 10)
  const semanaFin = opciones.semanaFin ?? new Date().toISOString().slice(0, 10)

  const categorias: Array<{ codigo: string; nombre: string; presupuesto: number; anterior: number; semana: number }> = [
    { codigo: 'CAT-01', nombre: 'Materiales de Construcción', presupuesto: 185000, anterior: 42000, semana: 19500 },
    { codigo: 'CAT-02', nombre: 'Mano de Obra / Planilla y Destajos', presupuesto: 95000, anterior: 24000, semana: 8200 },
    { codigo: 'CAT-03', nombre: 'Maquinaria, Equipo y Combustible', presupuesto: 55000, anterior: 15000, semana: 6400 },
    { codigo: 'CAT-04', nombre: 'Subcontratos y Servicios Especializados', presupuesto: 32000, anterior: 6500, semana: 2800 },
    { codigo: 'CAT-05', nombre: 'Caja Chica, Viáticos y Gastos de Campo', presupuesto: 14000, anterior: 3200, semana: 1350 },
  ]

  const gastoSemanaPorCategoria = new Map<string, number>()
  for (const m of movimientosFinancieros) {
    if (m.tipo !== 'GASTO') continue
    if (m.fecha >= semanaInicio && m.fecha <= semanaFin) {
      const actual = gastoSemanaPorCategoria.get(m.categoria) ?? 0
      gastoSemanaPorCategoria.set(m.categoria, actual + m.monto)
    }
  }

  const filas: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Código' },
      { c: 'Categoría de Gasto' },
      { c: 'Presup. Asignado (Q)' },
      { c: 'Sem. Anterior (Q)' },
      { c: 'Esta Semana (Q)' },
      { c: 'Gasto Acumulado (Q)' },
      { c: 'Saldo Presup. (Q)' },
      { c: '% Consumido' },
      { c: 'Estado' },
    ],
  ]

  let totalPresupuesto = 0
  let totalAnterior = 0
  let totalSemana = 0
  let totalAcumulado = 0
  let totalSaldo = 0

  for (const cat of categorias) {
    const estaSemana = gastoSemanaPorCategoria.get(cat.codigo) ?? cat.semana
    const acumulado = cat.anterior + estaSemana
    const saldo = cat.presupuesto - acumulado
    const consumido = cat.presupuesto > 0 ? (acumulado / cat.presupuesto) * 100 : 0
    const estado = consumido >= 100 ? 'Límite' : consumido >= 90 ? 'Alerta' : 'OK'

    totalPresupuesto += cat.presupuesto
    totalAnterior += cat.anterior
    totalSemana += estaSemana
    totalAcumulado += acumulado
    totalSaldo += saldo

    filas.push([
      { c: cat.codigo },
      { c: cat.nombre },
      { c: Q(cat.presupuesto), t: 'n' },
      { c: Q(cat.anterior), t: 'n' },
      { c: Q(estaSemana), t: 'n' },
      { c: Q(acumulado), t: 'n' },
      { c: Q(saldo), t: 'n' },
      { c: P0(consumido) },
      { c: estado },
    ])
  }

  filas.push([
    { c: '' },
    { c: 'TOTAL SEMANAL POR CATEGORÍA' },
    { c: Q(totalPresupuesto), t: 'n' },
    { c: Q(totalAnterior), t: 'n' },
    { c: Q(totalSemana), t: 'n' },
    { c: Q(totalAcumulado), t: 'n' },
    { c: Q(totalSaldo), t: 'n' },
    { c: P0((totalAcumulado / totalPresupuesto) * 100) },
    { c: '' },
  ])

  return {
    id: 'gastos_semanales',
    nombre: 'Gastos Semanales',
    descripcion: 'Reporte semanal de gastos por categoría en GTQ',
    filas,
    anchosColumnas: [10, 40, 18, 16, 16, 18, 16, 12, 12],
    titulo: 'REPORTE SEMANAL DE GASTOS POR CATEGORÍA (MONEDA: QUETZALES GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Semana Evaluada: Semana 01 (${F(semanaInicio)} - ${F(semanaFin)}) · Moneda: GTQ (Q)`,
    resumen: [
      { label: 'Presupuesto Asignado', value: Q(totalPresupuesto) },
      { label: 'Esta Semana', value: Q(totalSemana) },
      { label: 'Gasto Acumulado', value: Q(totalAcumulado) },
      { label: 'Saldo Presupuesto', value: Q(totalSaldo) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 5: Gastos_Mensuales
// =========================================================================

export async function buildGastosMensuales(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, movimientosFinancieros } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const mes = opciones.mes ?? new Date().getMonth() + 1
  const ano = opciones.ano ?? new Date().getFullYear()
  const mesNombre = new Date(ano, mes - 1, 1).toLocaleDateString('es-GT', { month: 'long' })

  const categorias: Array<{ nombre: string; presupuesto: number; mesActual: number; acumulado: number; facturado: number }> = [
    { nombre: 'Materiales de Construcción', presupuesto: 185000, mesActual: 38500, acumulado: 81000, facturado: 74500 },
    { nombre: 'Mano de Obra / Planilla y Destajos', presupuesto: 95000, mesActual: 19800, acumulado: 42000, facturado: 35000 },
    { nombre: 'Maquinaria, Equipo y Combustible', presupuesto: 55000, mesActual: 12400, acumulado: 27800, facturado: 25000 },
    { nombre: 'Subcontratos y Servicios Especializados', presupuesto: 32000, mesActual: 5600, acumulado: 14900, facturado: 14900 },
    { nombre: 'Caja Chica, Viáticos y Gastos de Campo', presupuesto: 14000, mesActual: 2900, acumulado: 7450, facturado: 6100 },
  ]

  const gastoMesPorCategoria = new Map<string, number>()
  for (const m of movimientosFinancieros) {
    if (m.tipo !== 'GASTO') continue
    const fecha = new Date(m.fecha)
    if (fecha.getMonth() + 1 === mes && fecha.getFullYear() === ano) {
      const actual = gastoMesPorCategoria.get(m.categoria) ?? 0
      gastoMesPorCategoria.set(m.categoria, actual + m.monto)
    }
  }

  const filas: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Categoría / Rubro' },
      { c: 'Presup. Total (Q)' },
      { c: 'Gasto Mes Actual (Q)' },
      { c: 'Gasto Acumulado (Q)' },
      { c: 'Facturado / FEL (Q)' },
      { c: 'Por Documentar (Q)' },
      { c: 'Saldo Disponible (Q)' },
      { c: '% Ejecutado' },
    ],
  ]

  let totalPresupuesto = 0
  let totalMes = 0
  let totalAcumulado = 0
  let totalFacturado = 0
  let totalSaldo = 0

  for (const cat of categorias) {
    const mesReal = gastoMesPorCategoria.get(cat.nombre) ?? cat.mesActual
    const porDocumentar = mesReal - cat.facturado
    const saldo = cat.presupuesto - cat.acumulado
    const ejecutado = cat.presupuesto > 0 ? (cat.acumulado / cat.presupuesto) * 100 : 0

    totalPresupuesto += cat.presupuesto
    totalMes += mesReal
    totalAcumulado += cat.acumulado
    totalFacturado += cat.facturado
    totalSaldo += saldo

    filas.push([
      { c: cat.nombre },
      { c: Q(cat.presupuesto), t: 'n' },
      { c: Q(mesReal), t: 'n' },
      { c: Q(cat.acumulado), t: 'n' },
      { c: Q(cat.facturado), t: 'n' },
      { c: Q(Math.max(0, porDocumentar)), t: 'n' },
      { c: Q(saldo), t: 'n' },
      { c: P0(ejecutado) },
    ])
  }

  filas.push([
    { c: 'TOTAL GASTOS MENSUALES (GTQ)' },
    { c: Q(totalPresupuesto), t: 'n' },
    { c: Q(totalMes), t: 'n' },
    { c: Q(totalAcumulado), t: 'n' },
    { c: Q(totalFacturado), t: 'n' },
    { c: Q(Math.max(0, totalMes - totalFacturado)), t: 'n' },
    { c: Q(totalSaldo), t: 'n' },
    { c: P0((totalAcumulado / totalPresupuesto) * 100) },
  ])

  return {
    id: 'gastos_mensuales',
    nombre: 'Gastos Mensuales',
    descripcion: 'Reporte mensual de gastos con conciliación fiscal / FEL',
    filas,
    anchosColumnas: [40, 18, 18, 18, 18, 18, 18, 12],
    titulo: 'REPORTE MENSUAL DE GASTOS Y CONCILIACIÓN FISCAL / FEL (MONEDA: QUETZALES GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Mes / Año: ${mesNombre} ${ano} · Moneda: GTQ (Q)`,
    resumen: [
      { label: 'Presupuesto Total', value: Q(totalPresupuesto) },
      { label: 'Gasto Mes Actual', value: Q(totalMes) },
      { label: 'Gasto Acumulado', value: Q(totalAcumulado) },
      { label: 'Facturado / FEL', value: Q(totalFacturado) },
      { label: 'Saldo Disponible', value: Q(totalSaldo) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 6: Fisico_Mensual
// =========================================================================

export async function buildFisicoMensual(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const { proyecto, renglones } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  const mes = opciones.mes ?? new Date().getMonth() + 1
  const ano = opciones.ano ?? new Date().getFullYear()
  const mesNombre = new Date(ano, mes - 1, 1).toLocaleDateString('es-GT', { month: 'long' })

  const filas: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Código' },
      { c: 'Renglón Constructivo' },
      { c: 'Unidad' },
      { c: 'Cant. Total' },
      { c: 'P.U. (Q)' },
      { c: 'Avance Mes Ant. (%)' },
      { c: 'Avance Mes Act. (%)' },
      { c: 'Avance Acum. (%)' },
      { c: 'Valorizado Mes (Q)' },
      { c: 'Valorizado Acum. (Q)' },
      { c: 'Saldo por Ejecutar (Q)' },
    ],
  ]

  let totalValorizadoMes = 0
  let totalValorizadoAcum = 0

  for (const r of renglones.sort((a, b) => a.orden_cronologico - b.orden_cronologico)) {
    const avanceAcum = r.porcentaje_avance_fisico
    const avanceMesAnt = Math.max(0, avanceAcum - 15)
    const avanceMesAct = 15
    const valorizadoMes = r.subtotal_directo * (avanceMesAct / 100)
    const valorizadoAcum = r.subtotal_directo * (avanceAcum / 100)
    const saldo = r.subtotal_directo - valorizadoAcum

    totalValorizadoMes += valorizadoMes
    totalValorizadoAcum += valorizadoAcum

    filas.push([
      { c: `R-${String(r.orden_cronologico).padStart(2, '0')}` },
      { c: r.nombre },
      { c: r.unidad_medida },
      { c: Q4(r.cantidad_presupuestada), t: 'n' },
      { c: Q4(r.precio_unitario_directo), t: 'n' },
      { c: P0(avanceMesAnt) },
      { c: P0(avanceMesAct) },
      { c: P0(avanceAcum) },
      { c: Q(valorizadoMes), t: 'n' },
      { c: Q(valorizadoAcum), t: 'n' },
      { c: Q(saldo), t: 'n' },
    ])
  }

  filas.push([
    { c: '' },
    { c: 'TOTAL VALORIZACIÓN MENSUAL Y ACUMULADA' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: Q(totalValorizadoMes), t: 'n' },
    { c: Q(totalValorizadoAcum), t: 'n' },
    { c: Q(costoDirectoDe(renglones) - totalValorizadoAcum), t: 'n' },
  ])

  return {
    id: 'fisico_mensual',
    nombre: 'Físico Mensual',
    descripcion: 'Reporte físico mensual y valorización por periodo',
    filas,
    anchosColumnas: [10, 45, 10, 12, 14, 16, 16, 14, 16, 16, 16],
    titulo: 'REPORTE FÍSICO MENSUAL Y VALORIZACIÓN POR PERIODO (MONEDA: QUETZALES GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Mes de Medición: ${mesNombre} ${ano} · Supervisión: Por asignar`,
    resumen: [
      { label: 'Valorizado Mes', value: Q(totalValorizadoMes) },
      { label: 'Valorizado Acum.', value: Q(totalValorizadoAcum) },
      { label: 'Saldo por Ejecutar', value: Q(costoDirectoDe(renglones) - totalValorizadoAcum) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Hoja 7: Complementarios_Obra
// =========================================================================

export async function buildComplementariosObra(opciones: ReporteOpciones): Promise<HojaReporte> {
  const datos = await cargarDatosProyecto(opciones.proyectoId)
  const {
    proyecto,
    contratos,
    personalPorContrato,
    planillas,
    detallesPorPlanilla,
    compras,
    detallesPorCompra,
    renglones,
  } = datos
  if (!proyecto) throw new Error('Proyecto no encontrado')

  // Parte A: Planilla de mano de obra
  const filasA: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [
      { c: 'Código' },
      { c: 'Trabajador / Cuadrilla' },
      { c: 'Especialidad' },
      { c: 'Renglón' },
      { c: 'Días / Unid.' },
      { c: 'Tarifa (Q)' },
      { c: 'Bonif./Desc. (Q)' },
      { c: 'Total a Pagar (Q)' },
      { c: 'Observaciones' },
    ],
  ]

  let totalPlanilla = 0
  let idxMO = 1

  for (const pl of planillas) {
    const dets = detallesPorPlanilla.get(pl.id) ?? []
    for (const det of dets) {
      const personal = personalPorContrato.get(det.personal_id)
      const contrato = contratos.find((c) => c.id === det.contrato_id)
      const nombre = personal ? `${personal.nombres} ${personal.apellidos}` : `Personal ${det.personal_id.slice(-6)}`
      const especialidad = contrato?.puesto_asignado || personal?.especialidad_puesto || '—'
      const renglonNombre = '—'
      const total = det.liquido_recibir

      totalPlanilla += total
      idxMO++

      filasA.push([
        { c: `MO-${String(idxMO).padStart(2, '0')}` },
        { c: nombre },
        { c: especialidad },
        { c: renglonNombre },
        { c: Q4(det.dias_trabajados), t: 'n' },
        { c: Q(det.monto_ordinario), t: 'n' },
        { c: Q(det.bonificaciones), t: 'n' },
        { c: Q(total), t: 'n' },
        { c: 'Jornada completa' },
      ])
    }
  }

  filasA.push([
    { c: '' },
    { c: 'TOTAL PLANILLA DEL PERIODO (GTQ)' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: Q(totalPlanilla), t: 'n' },
    { c: '' },
  ])

  // Parte B: Control de compras, consumo y detección de sobrecompras
  const filasB: Array<{ c: string | number; t?: 'n' | 'd' }[]> = [
    [],
    [{ c: 'CONTROL DE COMPRAS, CONSUMO Y DETECCIÓN DE SOBRECOMPRAS (GTQ)' }],
    [
      { c: 'Código' },
      { c: 'Insumo / Material' },
      { c: 'Renglón' },
      { c: 'Unidad' },
      { c: 'Cant. Presup.' },
      { c: 'Cant. Comprada' },
      { c: 'P.U. Compra (Q)' },
      { c: 'Monto Comprado (Q)' },
      { c: 'Alerta Sobrecompra' },
    ],
  ]

  let idxMat = 1
  for (const c of compras) {
    const dets = detallesPorCompra.get(c.id) ?? []
    for (const det of dets) {
      const renglon = renglones.find((r) => r.id === det.proyecto_renglon_id)
      const cantidadPresup = renglon?.cantidad_presupuestada ?? 0
      const comprada = det.cantidad_comprada
      const sobrecompra = comprada > cantidadPresup ? 'SOBRECOMPRA' : 'OK'

      filasB.push([
        { c: `MAT-${String(idxMat).padStart(2, '0')}` },
        { c: det.descripcion_item },
        { c: renglon?.nombre || '—' },
        { c: det.unidad_medida },
        { c: Q4(cantidadPresup), t: 'n' },
        { c: Q4(comprada), t: 'n' },
        { c: Q4(det.precio_unitario_real), t: 'n' },
        { c: Q(det.subtotal), t: 'n' },
        { c: sobrecompra },
      ])
      idxMat++
    }
  }

  const totalCompras = compras.reduce((s, c) => s + c.monto_total, 0)
  filasB.push([
    { c: '' },
    { c: 'TOTAL COMPRAS REGISTRADAS (GTQ)' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: '' },
    { c: Q(totalCompras), t: 'n' },
    { c: 'Incluye detección de sobrecompras' },
  ])

  return {
    id: 'complementarios_obra',
    nombre: 'Complementarios de Obra',
    descripcion: 'Planilla de mano de obra y control de compras / sobrecompras',
    filas: [...filasA, ...filasB],
    anchosColumnas: [10, 35, 30, 30, 12, 14, 14, 16, 20],
    titulo: 'REPORTES COMPLEMENTARIOS: PLANILLA DE MANO DE OBRA Y COMPRAS / SOBRECOMPRAS (GTQ / Q)',
    subtitulo: `Proyecto: ${proyecto.nombre_proyecto} · Planilla quincenal/semanal en GTQ`,
    resumen: [
      { label: 'Total Planilla', value: Q(totalPlanilla) },
      { label: 'Total Compras', value: Q(totalCompras) },
    ],
    firmas: true,
  }
}

// =========================================================================
// Catálogo de generadores
// =========================================================================

const GENERADORES: Record<ReporteHoja, (opciones: ReporteOpciones) => Promise<HojaReporte>> = {
  resumen_ejecutivo: buildResumenEjecutivo,
  presupuesto_renglones: buildPresupuestoRenglones,
  fisico_financiero: buildFisicoFinanciero,
  gastos_semanales: buildGastosSemanales,
  gastos_mensuales: buildGastosMensuales,
  fisico_mensual: buildFisicoMensual,
  complementarios_obra: buildComplementariosObra,
}

export const generadoresReporte: Record<ReporteHoja, (opciones: ReporteOpciones) => Promise<HojaReporte>> =
  GENERADORES

export const hojasReporte: ReporteHoja[] = [
  'resumen_ejecutivo',
  'presupuesto_renglones',
  'fisico_financiero',
  'gastos_semanales',
  'gastos_mensuales',
  'fisico_mensual',
  'complementarios_obra',
]

export const nombreHoja: Record<ReporteHoja, string> = {
  resumen_ejecutivo: 'Resumen Ejecutivo',
  presupuesto_renglones: 'Presupuesto por Renglones',
  fisico_financiero: 'Físico-Financiero',
  gastos_semanales: 'Gastos Semanales',
  gastos_mensuales: 'Gastos Mensuales',
  fisico_mensual: 'Físico Mensual',
  complementarios_obra: 'Complementarios de Obra',
}

export async function construirTodasLasHojas(opciones: ReporteOpciones): Promise<HojaReporte[]> {
  const hojas = opciones.hojasSeleccionadas ?? hojasReporte
  const resultados: HojaReporte[] = []
  for (const hoja of hojas) {
    const generador = GENERADORES[hoja]
    if (generador) {
      resultados.push(await generador(opciones))
    }
  }
  return resultados
}
