/**
 * CampoResumenPage - Resúmenes para campo, cotizaciones rápidas y alertas operativas (FASE11).
 * Panel operativo para el residente de obra con:
 *  - KPIs del proyecto activo (avance, presupuesto, gastos)
 *  - Cotización rápida a partir de un presupuesto aprobado
 *  - Alertas operativas (incidencias abiertas, saldos por cobrar, tareas atrasadas)
 * Persiste en AlmacenConstruccionOffline (localStorage + Firestore).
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
import { formatCurrency, formatNumber, formatDate, formatPercent } from '../lib/format'
import { getInternalSession } from '../auth/internalAuth'
import { puedeVerAlertas } from '../auth/rbac'
import type {
  Cotizacion,
  CotizacionEstado,
  EstimacionPeriodica,
  Proyecto,
  ProyectoRenglon,
  SaldoPorCobrar,
} from '../domain/entities'
import DataTable from '../components/DataTable'

// =========================================================================
// Tipos internos
// =========================================================================

interface CotizacionRapidaForm {
  numero_cotizacion: string
  cliente_id: string
  fecha_emision: string
  dias_validez: number
  condiciones_pago: string
  notas_alcance: string
}

interface AlertaOperativa {
  id: string
  tipo: 'INCIDENCIA_ABIERTA' | 'SALDO_PENDIENTE' | 'TAREA_ATRASADA' | 'ESTIMACION_SIN_PAGAR' | 'STOCK_BAJO'
  severidad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'
  titulo: string
  descripcion: string
  proyecto_id: string
  referencia_id?: string
  fecha: string
  leida: boolean
}

// =========================================================================
// CampoResumenPage
// =========================================================================

export default function CampoResumenPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [renglones, setRenglones] = useState<ProyectoRenglon[]>([])
  const [estimaciones, setEstimaciones] = useState<EstimacionPeriodica[]>([])
  const [saldos, setSaldos] = useState<SaldoPorCobrar[]>([])
  const [alertas, setAlertas] = useState<AlertaOperativa[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mostrarCotizacionRapida, setMostrarCotizacionRapida] = useState(false)

  const user = getInternalSession()
  const puedeVerAlertasPanel = puedeVerAlertas(user)

  const [cotForm, setCotForm] = useState<CotizacionRapidaForm>({
    numero_cotizacion: '',
    cliente_id: '',
    fecha_emision: new Date().toISOString().slice(0, 10),
    dias_validez: 15,
    condiciones_pago: '',
    notas_alcance: '',
  })

  // =========================================================================
  // Carga inicial
  // =========================================================================

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const pid = proyectoIdFromUrl
      if (pid) {
        const p = await almacenConstruccionOffline.obtenerProyectoPorId(pid)
        setProyecto(p ?? null)
        if (p) {
          const [rengs, ests, sals] = await Promise.all([
            almacenConstruccionOffline.obtenerRenglones(pid),
            almacenConstruccionOffline.obtenerEstimaciones(pid),
            almacenConstruccionOffline.obtenerSaldosPorCobrar(pid),
          ])
          setRenglones(rengs)
          setEstimaciones(ests)
          setSaldos(sals)
        }
      }
      // Generar alertas operativas
      const nuevasAlertas: AlertaOperativa[] = []
      const ahora = new Date()

      // Incidencias abiertas
      try {
        const incs = await almacenConstruccionOffline.obtenerBitacoraIncidencias(pid ?? '')
        const abiertas = incs.filter((i) => i.estado === 'ABIERTA')
        for (const inc of abiertas) {
          nuevasAlertas.push({
            id: `alerta-inc-${inc.id}`,
            tipo: 'INCIDENCIA_ABIERTA',
            severidad: inc.prioridad === 'CRITICA' ? 'CRITICA' : inc.prioridad === 'ALTA' ? 'ALTA' : 'MEDIA',
            titulo: `Incidencia abierta: ${inc.tipo}`,
            descripcion: inc.descripcion,
            proyecto_id: pid ?? '',
            referencia_id: inc.id,
            fecha: inc.fecha,
            leida: false,
          })
        }
      } catch {}

      // Saldos pendientes
      for (const sal of saldos) {
        if (sal.saldo_pendiente > 0) {
          nuevasAlertas.push({
            id: `alerta-saldo-${sal.id}`,
            tipo: 'SALDO_PENDIENTE',
            severidad: sal.estado === 'VENCIDO' ? 'CRITICA' : 'ALTA',
            titulo: 'Saldo pendiente por cobrar',
            descripcion: `Estimación ${sal.estimacion_id ?? ''} — pendiente Q ${formatCurrency(sal.saldo_pendiente)}`,
            proyecto_id: pid ?? '',
            referencia_id: sal.id,
            fecha: sal.creado_en,
            leida: false,
          })
        }
      }

      // Tareas atrasadas
      try {
        const tareas = await almacenConstruccionOffline.obtenerCronogramaTareas(pid ?? '')
        const atrasadas = tareas.filter(
          (t) => t.estado !== 'COMPLETADA' && new Date(t.fecha_fin_programada) < ahora,
        )
        for (const t of atrasadas) {
          nuevasAlertas.push({
            id: `alerta-tarea-${t.id}`,
            tipo: 'TAREA_ATRASADA',
            severidad: 'ALTA',
            titulo: `Tarea atrasada: ${t.tarea}`,
            descripcion: `Fecha programada: ${formatDate(t.fecha_fin_programada)}`,
            proyecto_id: pid ?? '',
            referencia_id: t.id,
            fecha: t.actualizado_en,
            leida: false,
          })
        }
      } catch {}

      // Estimaciones sin pagar
      for (const est of estimaciones) {
        if (est.estado === 'APROBADA') {
          nuevasAlertas.push({
            id: `alerta-est-${est.id}`,
            tipo: 'ESTIMACION_SIN_PAGAR',
            severidad: 'MEDIA',
            titulo: `Estimación ${est.numero_estimacion} sin pagar`,
            descripcion: `Neto a pagar: Q ${formatCurrency(est.monto_neto_pagar)}`,
            proyecto_id: pid ?? '',
            referencia_id: est.id,
            fecha: est.fecha_emision,
            leida: false,
          })
        }
      }

      setAlertas(nuevasAlertas)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar resumen de campo')
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl, saldos, estimaciones])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Cálculos de resumen
  // =========================================================================

  const resumen = useMemo(() => {
    const totalPresupuesto = renglones.reduce((acc, r) => acc + r.subtotal_venta, 0)
    const totalAvance =
      renglones.length > 0
        ? Math.round(
            (renglones.reduce((acc, r) => acc + r.porcentaje_avance_fisico, 0) /
              renglones.length) *
              100,
          ) / 100
        : 0
    const totalFacturado = estimaciones.reduce((acc, e) => acc + e.monto_estimado, 0)
    const totalPagado = saldos.reduce((acc, s) => acc + s.monto_pagado, 0)
    const totalPendiente = saldos.reduce((acc, s) => acc + s.saldo_pendiente, 0)
    return {
      totalPresupuesto,
      totalAvance,
      totalFacturado,
      totalPagado,
      totalPendiente,
      totalRenglones: renglones.length,
      renglonesCompletados: renglones.filter((r) => r.estado_ejecucion === 'COMPLETADO').length,
    }
  }, [renglones, estimaciones, saldos])

  const ESTADO_EJECUCION_LABELS: Record<string, string> = {
    PENDIENTE: 'Pendiente',
    ACTIVO: 'Activo',
    EN_PROCESO: 'En proceso',
    COMPLETADO: 'Completado',
  }

  // =========================================================================
  // Handlers
  // =========================================================================

  const handleGenerarCotizacionRapida = async () => {
    if (!proyectoIdFromUrl || !cotForm.cliente_id) {
      setError('Seleccione cliente y proyecto')
      return
    }
    try {
      const cot: Cotizacion = {
        id: `cot-rap-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        numero_cotizacion: cotForm.numero_cotizacion.trim(),
        proyecto_id: proyectoIdFromUrl,
        presupuesto_id: '', // se vincula después
        cliente_id: cotForm.cliente_id,
        fecha_emision: cotForm.fecha_emision,
        dias_validez: cotForm.dias_validez,
        condiciones_pago: cotForm.condiciones_pago.trim() || undefined,
        notas_alcance: cotForm.notas_alcance.trim() || undefined,
        estado: 'BORRADOR' as CotizacionEstado,
        fecha_aprobacion: undefined,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarCotizacion(cot)
      setMostrarCotizacionRapida(false)
      setCotForm({
        numero_cotizacion: '',
        cliente_id: '',
        fecha_emision: new Date().toISOString().slice(0, 10),
        dias_validez: 15,
        condiciones_pago: '',
        notas_alcance: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar cotización rápida')
    }
  }

  const handleMarcarAlertaLeida = async (id: string) => {
    setAlertas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, leida: true } : a)),
    )
  }

  // =========================================================================
  // Render
  // =========================================================================

  const alertasNoLeidas = alertas.filter((a) => !a.leida)
  const alertasCriticas = alertas.filter((a) => a.severidad === 'CRITICA')

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Resumen de campo</h1>
          <p className="text-slate-500 text-sm">
            Panel operativo para el residente de obra: KPIs, cotizaciones rápidas y alertas.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Link to="/projects" className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">
            Volver a proyectos
          </Link>
        </div>
      </div>

      {proyecto && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 mb-2">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="font-semibold text-slate-900">{proyecto.codigo_proyecto}</span>
            <span className="text-slate-500">·</span>
            <span className="font-bold text-teal-900">{proyecto.nombre_proyecto}</span>
            <span className="text-slate-500">·</span>
            <span>{proyecto.municipio}, {proyecto.departamento_id}</span>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Presupuesto venta</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(resumen.totalPresupuesto)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Avance físico</div>
          <div className={`text-2xl font-bold ${resumen.totalAvance >= 75 ? 'text-emerald-700' : 'text-slate-900'}`}>
            {formatPercent(resumen.totalAvance, 1)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Facturado</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(resumen.totalFacturado)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Pagado</div>
          <div className="text-2xl font-bold text-emerald-700">{formatCurrency(resumen.totalPagado)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Pendiente cobro</div>
          <div className={`text-2xl font-bold ${resumen.totalPendiente > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {formatCurrency(resumen.totalPendiente)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Renglones completados</div>
          <div className="text-2xl font-bold text-slate-900">
            {resumen.renglonesCompletados} / {resumen.totalRenglones}
          </div>
        </div>
      </div>

      {/* Alertas operativas */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">⚠️ Alertas operativas</span>
            {alertasNoLeidas.length > 0 && (
              <span className="text-[10px] font-bold rounded-full bg-rose-100 text-rose-700 px-2 py-0.5">
                {alertasNoLeidas.length} nuevas
              </span>
            )}
          </div>
          {puedeVerAlertasPanel && alertasCriticas.length > 0 && (
            <span className="text-[10px] font-bold rounded-full bg-rose-100 text-rose-700 px-2 py-0.5">
              🔴 {alertasCriticas.length} críticas
            </span>
          )}
        </div>
        <div className="p-3">
          {alertas.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-sm">
              ✅ No hay alertas operativas pendientes
            </div>
          ) : (
            <div className="space-y-2">
              {alertas.slice(0, 10).map((a) => (
                <div
                  key={a.id}
                  className={`flex items-center justify-between gap-3 p-2 rounded border ${
                    a.leida
                      ? 'border-slate-200 bg-slate-50'
                      : 'border-teal-200 bg-teal-50'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 ${
                          a.severidad === 'CRITICA'
                            ? 'bg-rose-100 text-rose-700'
                            : a.severidad === 'ALTA'
                            ? 'bg-amber-100 text-amber-700'
                            : a.severidad === 'MEDIA'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {a.severidad}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {a.titulo}
                      </span>
                      {!a.leida && (
                        <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded">
                          Nuevo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 truncate">{a.descripcion}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {formatDate(a.fecha)} ·
                      {a.tipo.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMarcarAlertaLeida(a.id)}
                    className="text-[10px] text-slate-400 hover:text-teal-600 underline decoration-1"
                  >
                    {a.leida ? 'Leída' : 'Marcar leída'}
                  </button>
                </div>
              ))}
              {alertas.length > 10 && (
                <p className="text-[10px] text-slate-400 text-center mt-2">
                  +{alertas.length - 10} alertas más
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Cotización rápida */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1">
            📝 Cotización rápida
          </h2>
          <button
            type="button"
            onClick={() => setMostrarCotizacionRapida((v) => !v)}
            className={`text-[11px] font-semibold rounded border px-2.5 py-1 transition-colors ${
              mostrarCotizacionRapida
                ? 'bg-teal-50 text-teal-700 border-teal-200'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            {mostrarCotizacionRapida ? 'Ocultar formulario' : 'Nueva cotización rápida'}
          </button>
        </div>

        {mostrarCotizacionRapida && (
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Número cotización
                </label>
                <input
                  type="text"
                  value={cotForm.numero_cotizacion}
                  onChange={(e) =>
                    setCotForm({ ...cotForm, numero_cotizacion: e.target.value })
                  }
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  placeholder="COT-001"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Cliente
                </label>
                <select
                  value={cotForm.cliente_id}
                  onChange={(e) => setCotForm({ ...cotForm, cliente_id: e.target.value })}
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                >
                  <option value="">Seleccionar cliente</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Fecha emisión
                </label>
                <input
                  type="date"
                  value={cotForm.fecha_emision}
                  onChange={(e) => setCotForm({ ...cotForm, fecha_emision: e.target.value })}
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Días validez
                </label>
                <input
                  type="number"
                  value={cotForm.dias_validez}
                  onChange={(e) => setCotForm({ ...cotForm, dias_validez: Number(e.target.value) || 15 })}
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  min="1"
                />
              </div>
              <div className="col-span-full sm:col-span-2 lg:col-span-4">
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Condiciones de pago
                </label>
                <input
                  type="text"
                  value={cotForm.condiciones_pago}
                  onChange={(e) =>
                    setCotForm({ ...cotForm, condiciones_pago: e.target.value })
                  }
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  placeholder="Ej. 50% anticipo, 50% contra entrega"
                />
              </div>
              <div className="col-span-full sm:col-span-2 lg:col-span-4">
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Notas de alcance
                </label>
                <input
                  type="text"
                  value={cotForm.notas_alcance}
                  onChange={(e) => setCotForm({ ...cotForm, notas_alcance: e.target.value })}
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  placeholder="Alcance de la cotización rápida"
                />
              </div>
              <div className="flex items-end lg:col-span-2">
                <button
                  type="button"
                  onClick={handleGenerarCotizacionRapida}
                  disabled={!proyectoIdFromUrl || !cotForm.cliente_id}
                  className="w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 bg-teal-700 text-white hover:bg-teal-800"
                >
                  Generar cotización rápida
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Renglones del proyecto (resumen tabular) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Renglones del proyecto</h2>
          <Link
            to="/schedule"
            className="text-[10px] text-teal-600 hover:text-teal-800 underline decoration-1 font-semibold"
          >
            Ver cronograma →
          </Link>
        </div>
        <DataTable
          data={renglones as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            {
              key: 'nombre',
              header: 'Renglón',
              minWidth: 180,
              render: (v) => String(v ?? '—'),
            },
            {
              key: 'fase_constructiva',
              header: 'Fase',
              width: 130,
              render: (v) => String(v ?? '—'),
            },
            {
              key: 'cantidad_presupuestada',
              header: 'Cant. presup.',
              width: 110,
              align: 'right',
              render: (v) => formatNumber(v as number, 4),
            },
            {
              key: 'precio_unitario_venta',
              header: 'P.U. venta (Q)',
              width: 120,
              align: 'right',
              render: (v) => formatCurrency(v as number),
            },
            {
              key: 'subtotal_venta',
              header: 'Subtotal venta (Q)',
              width: 130,
              align: 'right',
              render: (v) => formatCurrency(v as number),
            },
            {
              key: 'estado_ejecucion',
              header: 'Estado',
              width: 110,
              render: (v) => {
                const ev = v as string
                const color =
                  ev === 'COMPLETADO'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : ev === 'EN_PROCESO' || ev === 'ACTIVO'
                    ? 'text-amber-700 bg-amber-50 border-amber-200'
                    : 'text-slate-700 bg-slate-50 border-slate-200'
                return (
                  <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                    {ESTADO_EJECUCION_LABELS[ev] ?? ev}
                  </span>
                )
              },
            },
            {
              key: 'porcentaje_avance_fisico',
              header: 'Avance %',
              width: 90,
              align: 'right',
              render: (v) => formatPercent(v as number, 0),
            },
          ]}
          emptyMessage="No hay renglones en este proyecto"
          emptyIcon="📋"
          maxHeight={350}
        />
      </div>

      {cargando && <p className="text-[10px] text-teal-600 animate-pulse">Cargando resumen de campo…</p>}
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  )
}
