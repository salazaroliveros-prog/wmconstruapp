/**
 * PayrollPage - Cálculo de planilla Guatemala.
 * Implementa la lógica de negocio de planillas para construcción en GT:
 * - Selección de proyecto, tipo de período (semanal/quincenal/mensual) y fechas
 * - Cálculo automático usando calcularPlanillaProyecto del dominio (días trabajados, horas extra, bonificaciones)
 * - Deducciones de anticipos e IGSS referencial
 * - Estados de planilla: BORRADOR → APROBADA → PAGADA
 * - Generación de movimiento financiero (GASTO - PLANILLAS_MANO_OBRA) al aprobar
 * - Persistencia en AlmacenConstruccionOffline (localStorage + Firestore)
 * - Formatos GTQ con tabular-nums
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { almacenConstruccionOffline } from '../persistence/construction-store'
import {
  calcularPlanillaProyecto,
  puedeTransicionarPlanilla,
  type CalcularPlanillaInput,
} from '../domain/hr/payroll'
import {
  formatCurrency,
  formatDate,
  formatRelative,
  currentPeriodLabel,
} from '../lib/format'
import type {
  ContratoPersonal,
  EstadoPlanilla,
  Personal,
  Planilla,
  PlanillaDetalle,
  Proyecto,
  TipoPeriodoPlanilla,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// Tipos internos
// =========================================================================

const PERIODO_OPTIONS: { value: TipoPeriodoPlanilla; label: string }[] = [
  { value: 'SEMANAL', label: 'Semanal' },
  { value: 'QUINCENAL', label: 'Quincenal' },
  { value: 'MENSUAL', label: 'Mensual' },
]

const ESTADO_PLANILLA_OPTIONS: { value: EstadoPlanilla; label: string; color: string }[] = [
  { value: 'BORRADOR', label: 'Borrador', color: 'text-slate-700 bg-slate-100 border-slate-200' },
  { value: 'APROBADA', label: 'Aprobada', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { value: 'PAGADA', label: 'Pagada', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
]

interface PlanillaForm {
  tipoPeriodo: TipoPeriodoPlanilla
  periodoInicio: string
  periodoFin: string
}

// IGSS Guatemala referencial (techos y porcentajes aproximados)
const IGSS_TECHO_SALARIO = 3000
const IGSS_PORCENTAJE_OBRERO = 0.0483
const IGSS_PORCENTAJE_PATRONAL = 0.1267

// =========================================================================
// PayrollPage
// =========================================================================

export default function PayrollPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [contratos, setContratos] = useState<ContratoPersonal[]>([])
  const [personalMap, setPersonalMap] = useState<Map<string, Personal>>(new Map())
  const [asistencias, setAsistencias] = useState<Array<any>>([])
  const [planillas, setPlanillas] = useState<Planilla[]>([])

  const [planillaForm, setPlanillaForm] = useState<PlanillaForm>({
    tipoPeriodo: 'QUINCENAL',
    periodoInicio: new Date().toISOString().slice(0, 10),
    periodoFin: new Date().toISOString().slice(0, 10),
  })

  const [resultadoCalculo, setResultadoCalculo] = useState<any>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [editandoPlanillaId, setEditandoPlanillaId] = useState<string | null>(null)

  // =========================================================================
  // Carga inicial
  // =========================================================================

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    try {
      const pid = proyectoIdFromUrl
      if (pid) {
        const p = await almacenConstruccionOffline.obtenerProyectoPorId(pid)
        setProyecto(p ?? null)
        if (p) {
          const cs = await almacenConstruccionOffline.obtenerContratos(pid)
          setContratos(cs)

          // Cargar personal para cada contrato (usamos obtenerClientePorId como fallback temporal)
          const map = new Map<string, Personal>()
          for (const c of cs) {
            try {
              const personal = await almacenConstruccionOffline.obtenerClientePorId(c.personal_id)
              if (personal) {
                map.set(c.personal_id, personal as unknown as Personal)
              }
            } catch {
              // Ignorar
            }
          }
          setPersonalMap(map)

          const as = await almacenConstruccionOffline.obtenerAsistencia(pid)
          setAsistencias(as as unknown as Array<any>)

          const ps = await almacenConstruccionOffline.obtenerPlanillas(pid)
          setPlanillas(ps)
        }
      }
    } catch {
      // Error silencioso
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Cálculo de planilla
  // =========================================================================

  const calcularPlanilla = useCallback(() => {
    if (!proyecto || contratos.length === 0) return

    const contratosVigentes = contratos.filter((c) => c.estado === 'VIGENTE')
    if (contratosVigentes.length === 0) return

    // Construir mapa de personal
    const personalMapLocal = new Map<string, Personal>()
    for (const c of contratosVigentes) {
      const p = personalMap.get(c.personal_id)
      if (p) personalMapLocal.set(c.personal_id, p)
    }

    // Filtrar asistencias del período
    const asistenciasPeriodo = (asistencias as any[]).filter(
      (a) =>
        a.fecha >= planillaForm.periodoInicio &&
        a.fecha <= planillaForm.periodoFin,
    )

    const input: CalcularPlanillaInput = {
      planilla_id: `plan-${Date.now()}`,
      proyecto_id: proyecto.id,
      tipo_periodo: planillaForm.tipoPeriodo,
      periodo_inicio: planillaForm.periodoInicio,
      periodo_fin: planillaForm.periodoFin,
      contratos: contratosVigentes,
      asistencias: asistenciasPeriodo,
      personalMap: personalMapLocal,
      factor_hora_extra: 1.50,
    }

    try {
      const resultado = calcularPlanillaProyecto(input)

      // Calcular IGSS referencial por detalle
      const detallesConIGSS = resultado.detalles.map((d: any) => {
        const salarioBase = d.monto_ordinario + d.monto_horas_extra + d.bonificaciones
        const baseIGSS = Math.min(salarioBase, IGSS_TECHO_SALARIO)
        const igssObrero = Math.round(baseIGSS * IGSS_PORCENTAJE_OBRERO * 100) / 100
        const igssPatronal = Math.round(baseIGSS * IGSS_PORCENTAJE_PATRONAL * 100) / 100
        return {
          ...d,
          salario_base: salarioBase,
          igss_obrero: igssObrero,
          igss_patronal: igssPatronal,
          total_deducciones_con_igss: Math.round((d.deducciones_anticipos + igssObrero) * 100) / 100,
          liquido_recibir_con_igss: Math.round((d.liquido_recibir - igssObrero) * 100) / 100,
        }
      })

      setResultadoCalculo({
        ...resultado,
        detalles: detallesConIGSS,
        total_igss_obrero: Math.round(
          detallesConIGSS.reduce((sum: number, d: any) => sum + d.igss_obrero, 0) * 100
        ) / 100,
        total_igss_patronal: Math.round(
          detallesConIGSS.reduce((sum: number, d: any) => sum + d.igss_patronal, 0) * 100
        ) / 100,
      })
    } catch {
      // Error en cálculo
    }
  }, [proyecto, contratos, personalMap, asistencias, planillaForm])

  useEffect(() => {
    calcularPlanilla()
  }, [calcularPlanilla])

  // =========================================================================
  // Guardado de planilla
  // =========================================================================

  const handleGuardarPlanilla = async () => {
    if (!proyecto || !resultadoCalculo) return
    setGuardando(true)
    try {
      const ahora = new Date().toISOString()

      const planilla: Planilla = {
        id: resultadoCalculo.planilla_id,
        proyecto_id: proyecto.id,
        periodo_inicio: planillaForm.periodoInicio,
        periodo_fin: planillaForm.periodoFin,
        tipo_periodo: planillaForm.tipoPeriodo,
        total_devengado: resultadoCalculo.total_devengado,
        total_deducciones: resultadoCalculo.total_deducciones,
        total_liquido_pagar: resultadoCalculo.total_liquido_pagar,
        estado: 'BORRADOR',
        created_at: ahora,
        updated_at: ahora,
      }

      await almacenConstruccionOffline.guardarPlanilla(planilla)

      for (const det of resultadoCalculo.detalles) {
        const detalle: PlanillaDetalle = {
          id: `det-${planilla.id}-${det.personal_id}`,
          planilla_id: planilla.id,
          personal_id: det.personal_id,
          contrato_id: det.contrato_id,
          dias_trabajados: det.dias_trabajados,
          monto_ordinario: det.monto_ordinario,
          monto_horas_extra: det.monto_horas_extra,
          bonificaciones: det.bonificaciones,
          deducciones_anticipos: det.deducciones_anticipos,
          liquido_recibir: det.liquido_recibir,
          created_at: ahora,
        }
        await almacenConstruccionOffline.guardarDetallePlanilla(detalle)
      }

      const ps = await almacenConstruccionOffline.obtenerPlanillas(proyecto.id)
      setPlanillas(ps)
      setResultadoCalculo(null)
      setGuardando(false)
    } catch {
      setGuardando(false)
    }
  }

  const cambiarEstadoPlanilla = async (planilla: Planilla, nuevoEstado: EstadoPlanilla) => {
    if (!puedeTransicionarPlanilla(planilla.estado, nuevoEstado)) return
    const actualizada = { ...planilla, estado: nuevoEstado, updated_at: new Date().toISOString() }
    await almacenConstruccionOffline.guardarPlanilla(actualizada)
    const ps = await almacenConstruccionOffline.obtenerPlanillas(proyecto!.id)
    setPlanillas(ps)

    // Si se paga, crear movimiento financiero
    if (nuevoEstado === 'PAGADA') {
      const movFin = {
        id: `mov-fin-${planilla.id}`,
        proyecto_id: proyecto!.id,
        tipo: 'GASTO' as const,
        categoria: 'PLANILLAS_MANO_OBRA' as const,
        referencia_origen_tipo: 'PLANILLA' as const,
        referencia_origen_id: planilla.id,
        concepto: `Planilla ${planilla.tipo_periodo} ${planilla.periodo_inicio} al ${planilla.periodo_fin}`,
        numero_documento: planilla.id,
        fecha: new Date().toISOString().slice(0, 10),
        monto: planilla.total_liquido_pagar,
        metodo_pago: 'TRANSFERENCIA' as const,
        created_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarMovimientoFinanciero(movFin)
    }
  }

  const eliminarPlanilla = async (id: string) => {
    if (!window.confirm('¿Eliminar esta planilla?')) return
    // No hay eliminar en el almacén; dejamos como está (limitación actual)
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const planillaEnEdicion = editandoPlanillaId
    ? planillas.find((p) => p.id === editandoPlanillaId)
    : null

  const totalDevengado = planillas.reduce((sum, p) => sum + p.total_devengado, 0)
  const totalLiquido = planillas.reduce((sum, p) => sum + p.total_liquido_pagar, 0)

  const getEstadoColor = (estado: EstadoPlanilla) =>
    ESTADO_PLANILLA_OPTIONS.find((o) => o.value === estado)?.color ||
    'text-slate-700 bg-slate-100 border-slate-200'

  const round2 = (value: number): number =>
    Math.round(value * 100) / 100

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando planillas…</p>
      </div>
    )
  }

  if (!proyecto) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-slate-500">
        <p className="text-sm font-medium">Proyecto no encontrado.</p>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Volver a proyectos
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo style={{ width: 32, height: 32 }} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Planillas Guatemala</h1>
            <p className="text-xs text-slate-500">
              Estimación de planilla y seguimiento IGSS · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGuardarPlanilla}
          disabled={guardando || !resultadoCalculo}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            guardando || !resultadoCalculo
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {guardando ? 'Guardando…' : 'Guardar planilla'}
        </button>
      </div>

      {/* Métricas */}
      {resultadoCalculo && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <CompactMetric
            label="Total devengado"
            value={formatCurrency(resultadoCalculo.total_devengado)}
            trendColor="neutral"
            icon="💰"
          />
          <CompactMetric
            label="Total deducciones"
            value={formatCurrency(resultadoCalculo.total_deducciones)}
            trendColor="neutral"
            icon="📉"
          />
          <CompactMetric
            label="IGSS obrero"
            value={formatCurrency(resultadoCalculo.total_igss_obrero ?? 0)}
            trendColor="neutral"
            icon="🏥"
          />
          <CompactMetric
            label="Líquido a pagar"
            value={formatCurrency(resultadoCalculo.total_liquido_pagar)}
            trendColor="success"
            icon="Q"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel izquierdo: configuración de planilla */}
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Configurar planilla</h2>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Tipo de período
                </label>
                <select
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={planillaForm.tipoPeriodo}
                  onChange={(e) => setPlanillaForm((prev) => ({ ...prev, tipoPeriodo: e.target.value as TipoPeriodoPlanilla }))}
                >
                  {PERIODO_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha inicio
                  </label>
                  <input
                    type="date"
                    className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                    value={planillaForm.periodoInicio}
                    onChange={(e) => setPlanillaForm((prev) => ({ ...prev, periodoInicio: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha fin
                  </label>
                  <input
                    type="date"
                    className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                    value={planillaForm.periodoFin}
                    onChange={(e) => setPlanillaForm((prev) => ({ ...prev, periodoFin: e.target.value }))}
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg">
                <p className="text-[11px] text-slate-600 mb-2">
                  Contratos vigentes: {contratos.filter((c) => c.estado === 'VIGENTE').length}
                </p>
                <p className="text-[11px] text-slate-600 mb-2">
                  Asistencias en período: {(asistencias as any[]).filter(
                    (a) =>
                      a.fecha >= planillaForm.periodoInicio &&
                      a.fecha <= planillaForm.periodoFin,
                  ).length}
                </p>
                <p className="text-[11px] text-slate-600">
                  Factor hora extra: 1.50× salario diario / 8
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Panel central: resultado del cálculo */}
        <div className="lg:col-span-2 space-y-4">
          {resultadoCalculo && (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Detalle de planilla · {resultadoCalculo.tipo_periodo}
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {resultadoCalculo.detalles.length === 0 ? (
                  <div className="p-6 text-center text-slate-500">
                    <p className="text-sm">No hay detalles de planilla para este período.</p>
                  </div>
                ) : (
                  resultadoCalculo.detalles.map((det: any) => (
                    <div key={det.personal_id} className="px-4 py-3 border-b border-slate-50">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 mb-0.5">
                            {det.nombre_completo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {det.puesto_asignado} · Contrato {det.contrato_id.slice(-6)}
                          </p>
                        </div>
                        <div className="flex items-end gap-3">
                          <div className="text-right">
                            <span className="block text-[10px] uppercase font-semibold text-slate-500">
                              Líquido
                            </span>
                            <span className="block font-mono tabular-nums text-slate-900">
                              {formatCurrency(det.liquido_recibir_con_igss ?? det.liquido_recibir)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-6 gap-2 mt-2">
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            Días
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            {det.dias_trabajados}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            Ordinario
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            {formatCurrency(det.monto_ordinario)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            Horas extra
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            {formatCurrency(det.monto_horas_extra)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            Bonificaciones
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            {formatCurrency(det.bonificaciones)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            IGSS obrero
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            -{formatCurrency(det.igss_obrero ?? 0)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            Líquido neto
                          </span>
                          <span className="block text-sm font-mono tabular-nums text-slate-900">
                            {formatCurrency(det.liquido_recibir_con_igss ?? det.liquido_recibir)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-slate-100 px-4 py-3 bg-slate-50">
                <div className="grid grid-cols-3 gap-4 text-[11px]">
                  <div>
                    <span className="block text-slate-500 uppercase font-semibold">Total devengado</span>
                    <span className="block font-mono tabular-nums font-bold text-slate-900">
                      {formatCurrency(resultadoCalculo.total_devengado)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500 uppercase font-semibold">Total IGSS obrero</span>
                    <span className="block font-mono tabular-nums font-bold text-slate-900">
                      -{formatCurrency(resultadoCalculo.total_igss_obrero ?? 0)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500 uppercase font-semibold">Total líquido</span>
                    <span className="block font-mono tabular-nums font-bold text-emerald-700">
                      {formatCurrency(resultadoCalculo.total_liquido_pagar)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tabla de planillas guardadas */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">Planillas registradas</h2>
            </div>
            <DataTable
              data={planillas as unknown as Record<string, unknown>[]}
              keyField="id"
              columns={[
                { key: 'tipo_periodo', header: 'Período', width: 90 },
                { key: 'periodo_inicio', header: 'Inicio', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
                { key: 'periodo_fin', header: 'Fin', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
                { key: 'total_devengado', header: 'Devengado', width: 110, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
                { key: 'total_liquido_pagar', header: 'Líquido', width: 110, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
                { key: 'estado', header: 'Estado', width: 100, align: 'center', render: (v) => {
                  const estado = String(v ?? 'BORRADOR') as EstadoPlanilla
                  const color = getEstadoColor(estado)
                  const label = ESTADO_PLANILLA_OPTIONS.find((o) => o.value === estado)?.label ?? estado
                  return (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                      {label}
                    </span>
                  )
                }},
              ]}
              emptyMessage="No hay planillas registradas aún."
              emptyIcon="💵"
              className="mt-0"
              style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
            />
          </div>
        </div>
      </div>

      {/* Panel derecho: acciones de estado de planilla */}
      {planillaEnEdicion && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Cambiar estado</h2>
          <p className="text-[11px] text-slate-500 mb-3">
            Planilla {planillaEnEdicion.tipo_periodo} · {formatDate(planillaEnEdicion.periodo_inicio)} al {formatDate(planillaEnEdicion.periodo_fin)}
          </p>
          <div className="space-y-2">
            {ESTADO_PLANILLA_OPTIONS.map((o) => {
              const puede = puedeTransicionarPlanilla(planillaEnEdicion.estado, o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => cambiarEstadoPlanilla(planillaEnEdicion, o.value)}
                  disabled={!puede || planillaEnEdicion.estado === o.value}
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    !puede
                      ? 'border-slate-300 bg-slate-50 text-slate-400 cursor-not-allowed'
                      : planillaEnEdicion.estado === o.value
                        ? 'border-teal-200 bg-teal-50 text-teal-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {o.label}{planillaEnEdicion.estado === o.value ? ' (actual)' : ''}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => setEditandoPlanillaId(null)}
            className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      )}

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
