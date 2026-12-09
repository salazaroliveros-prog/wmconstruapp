/**
 * EstimacionesPage - Estimaciones periódicas, anticipos, retenciones y saldo por cobrar (FASE9).
 * Gestiona el flujo de facturación y cobro de obras:
 *  - Estimaciones periódicas con avance por renglón
 *  - Anticipos (movilización, materiales, equipo)
 *  - Retenciones (garantía, impuestos, otros)
 *  - Saldo por cobrar por proyecto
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
import { formatDate, formatCurrency, formatNumber } from '../lib/format'
import { getInternalSession } from '../auth/internalAuth'
import { puedeEditarFinanzas } from '../auth/rbac'
import type {
  Anticipo,
  DetalleEstimacion,
  EstimacionPeriodica,
  EstadoEstimacion,
  Proyecto,
  Retencion,
  SaldoPorCobrar,
  TipoAnticipo,
  TipoRetencion,
} from '../domain/entities'
import DataTable from '../components/DataTable'

// =========================================================================
// Tipos internos de formulario
// =========================================================================

interface EstimacionForm {
  numero_estimacion: string
  periodo_inicio: string
  periodo_fin: string
  fecha_emision: string
  monto_estimado: number
  monto_anticipo: number
  monto_retencion: number
  estado: EstadoEstimacion
  observaciones: string
}

interface DetalleForm {
  proyecto_renglon_id: string
  cantidad_ejecutada: number
  cantidad_presupuestada: number
  precio_unitario: number
  observaciones: string
}

interface AnticipoForm {
  tipo: TipoAnticipo
  monto: number
  fecha: string
  numero_documento: string
  descripcion: string
  estado: 'ACTIVO' | 'AMORTIZADO' | 'ANULADO'
}

interface RetencionForm {
  tipo: TipoRetencion
  monto: number
  fecha: string
  numero_documento: string
  descripcion: string
  estado: 'ACTIVA' | 'LIBERADA' | 'ANULADA'
}

interface SaldoCobrarForm {
  estimacion_id?: string
  monto_facturado: number
  monto_pagado: number
  fecha_vencimiento?: string
  estado: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO'
}

// =========================================================================
// EstimacionesPage
// =========================================================================

export default function EstimacionesPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [estimaciones, setEstimaciones] = useState<EstimacionPeriodica[]>([])
  const [detallesEstimacion, setDetallesEstimacion] = useState<DetalleEstimacion[]>([])
  const [anticipos, setAnticipos] = useState<Anticipo[]>([])
  const [retenciones, setRetenciones] = useState<Retencion[]>([])
  const [saldos, setSaldos] = useState<SaldoPorCobrar[]>([])

  const user = getInternalSession()
  const puedeEditar = puedeEditarFinanzas(user)

  // Formularios
  const [estForm, setEstForm] = useState<EstimacionForm>({
    numero_estimacion: '',
    periodo_inicio: new Date().toISOString().slice(0, 10),
    periodo_fin: new Date().toISOString().slice(0, 10),
    fecha_emision: new Date().toISOString().slice(0, 10),
    monto_estimado: 0,
    monto_anticipo: 0,
    monto_retencion: 0,
    estado: 'BORRADOR',
    observaciones: '',
  })
  const [detForm, setDetForm] = useState<DetalleForm>({
    proyecto_renglon_id: '',
    cantidad_ejecutada: 0,
    cantidad_presupuestada: 0,
    precio_unitario: 0,
    observaciones: '',
  })
  const [antForm, setAntForm] = useState<AnticipoForm>({
    tipo: 'ANTICIPO_MOVILIZACION',
    monto: 0,
    fecha: new Date().toISOString().slice(0, 10),
    numero_documento: '',
    descripcion: '',
    estado: 'ACTIVO',
  })
  const [retForm, setRetForm] = useState<RetencionForm>({
    tipo: 'RETENCION_GARANTIA',
    monto: 0,
    fecha: new Date().toISOString().slice(0, 10),
    numero_documento: '',
    descripcion: '',
    estado: 'ACTIVA',
  })
  const [salForm, setSalForm] = useState<SaldoCobrarForm>({
    estimacion_id: undefined,
    monto_facturado: 0,
    monto_pagado: 0,
    fecha_vencimiento: undefined,
    estado: 'PENDIENTE',
  })

  const [activeTab, setActiveTab] = useState<'estimaciones' | 'anticipos' | 'retenciones' | 'saldos'>('estimaciones')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [estSelId, setEstSelId] = useState<string | null>(null)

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
        const [ests, ants, rets, sals] = await Promise.all([
          almacenConstruccionOffline.obtenerEstimaciones(pid),
          almacenConstruccionOffline.obtenerAnticipos(pid),
          almacenConstruccionOffline.obtenerRetenciones(pid),
          almacenConstruccionOffline.obtenerSaldosPorCobrar(pid),
        ])
        setEstimaciones(ests)
        setAnticipos(ants)
        setRetenciones(rets)
        setSaldos(sals)
        if (ests.length > 0) {
          setEstSelId(ests[0].id)
          const dets = await almacenConstruccionOffline.obtenerDetalleEstimacion(ests[0].id)
          setDetallesEstimacion(dets)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar estimaciones')
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Handlers estimaciones
  // =========================================================================

  const handleGuardarEstimacion = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const est: EstimacionPeriodica = {
        id: `est-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        numero_estimacion: estForm.numero_estimacion.trim(),
        periodo_inicio: estForm.periodo_inicio,
        periodo_fin: estForm.periodo_fin,
        fecha_emision: estForm.fecha_emision,
        monto_estimado: estForm.monto_estimado,
        monto_anticipo: estForm.monto_anticipo,
        monto_retencion: estForm.monto_retencion,
        monto_neto_pagar:
          estForm.monto_estimado - estForm.monto_anticipo - estForm.monto_retencion,
        estado: estForm.estado,
        fecha_aprobacion: estForm.estado === 'APROBADA' ? new Date().toISOString().slice(0, 10) : undefined,
        observaciones: estForm.observaciones.trim() || undefined,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarEstimacion(est)
      setEstimaciones((prev) => [est, ...prev])
      if (!estSelId) setEstSelId(est.id)
      setEstForm({
        numero_estimacion: '',
        periodo_inicio: new Date().toISOString().slice(0, 10),
        periodo_fin: new Date().toISOString().slice(0, 10),
        fecha_emision: new Date().toISOString().slice(0, 10),
        monto_estimado: 0,
        monto_anticipo: 0,
        monto_retencion: 0,
        estado: 'BORRADOR',
        observaciones: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar estimación')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarDetalle = async () => {
    if (!estSelId) {
      setError('Seleccione una estimación primero')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const det: DetalleEstimacion = {
        id: `det-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        estimacion_id: estSelId,
        proyecto_renglon_id: detForm.proyecto_renglon_id,
        cantidad_ejecutada: detForm.cantidad_ejecutada,
        cantidad_presupuestada: detForm.cantidad_presupuestada,
        precio_unitario: detForm.precio_unitario,
        subtotal:
          Math.round(detForm.cantidad_ejecutada * detForm.precio_unitario * 100) / 100,
        observaciones: detForm.observaciones.trim() || undefined,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarDetalleEstimacion(det)
      setDetallesEstimacion((prev) => [det, ...prev])
      setDetForm({
        proyecto_renglon_id: '',
        cantidad_ejecutada: 0,
        cantidad_presupuestada: 0,
        precio_unitario: 0,
        observaciones: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar detalle de estimación')
    } finally {
      setGuardando(false)
    }
  }

  const handleCambiarEstadoEstimacion = async (id: string, nuevoEstado: EstadoEstimacion) => {
    try {
      const est = estimaciones.find((e) => e.id === id)
      if (!est) return
      const actualizada = {
        ...est,
        estado: nuevoEstado,
        fecha_aprobacion:
          nuevoEstado === 'APROBADA'
            ? new Date().toISOString().slice(0, 10)
            : est.fecha_aprobacion,
        actualizado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarEstimacion(actualizada)
      setEstimaciones((prev) =>
        prev.map((e) => (e.id === id ? actualizada : e)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar estado de estimación')
    }
  }

  // =========================================================================
  // Handlers anticipos
  // =========================================================================

  const handleGuardarAnticipo = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const ant: Anticipo = {
        id: `ant-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        tipo: antForm.tipo,
        monto: antForm.monto,
        fecha: antForm.fecha,
        numero_documento: antForm.numero_documento.trim() || undefined,
        descripcion: antForm.descripcion.trim() || undefined,
        estado: antForm.estado,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarAnticipo(ant)
      setAnticipos((prev) => [ant, ...prev])
      setAntForm({
        tipo: 'ANTICIPO_MOVILIZACION',
        monto: 0,
        fecha: new Date().toISOString().slice(0, 10),
        numero_documento: '',
        descripcion: '',
        estado: 'ACTIVO',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar anticipo')
    } finally {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Handlers retenciones
  // =========================================================================

  const handleGuardarRetencion = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const ret: Retencion = {
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        tipo: retForm.tipo,
        monto: retForm.monto,
        fecha: retForm.fecha,
        numero_documento: retForm.numero_documento.trim() || undefined,
        descripcion: retForm.descripcion.trim() || undefined,
        estado: retForm.estado,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarRetencion(ret)
      setRetenciones((prev) => [ret, ...prev])
      setRetForm({
        tipo: 'RETENCION_GARANTIA',
        monto: 0,
        fecha: new Date().toISOString().slice(0, 10),
        numero_documento: '',
        descripcion: '',
        estado: 'ACTIVA',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar retención')
    } finally {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Handlers saldos por cobrar
  // =========================================================================

  const handleGuardarSaldo = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const sal: SaldoPorCobrar = {
        id: `sal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        estimacion_id: salForm.estimacion_id,
        monto_facturado: salForm.monto_facturado,
        monto_pagado: salForm.monto_pagado,
        saldo_pendiente:
          salForm.monto_facturado - salForm.monto_pagado,
        fecha_vencimiento: salForm.fecha_vencimiento,
        estado: salForm.estado,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarSaldoPorCobrar(sal)
      setSaldos((prev) => [sal, ...prev])
      setSalForm({
        estimacion_id: undefined,
        monto_facturado: 0,
        monto_pagado: 0,
        fecha_vencimiento: undefined,
        estado: 'PENDIENTE',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar saldo por cobrar')
    } finally {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Cálculos de resumen
  // =========================================================================

  const resumen = useMemo(() => {
    const totalFacturado = estimaciones.reduce((acc, e) => acc + e.monto_estimado, 0)
    const totalAnticipo = anticipos.reduce((acc, a) => acc + a.monto, 0)
    const totalRetencion = retenciones.reduce((acc, r) => acc + r.monto, 0)
    const totalPagado = saldos.reduce((acc, s) => acc + s.monto_pagado, 0)
    const totalPendiente = saldos.reduce((acc, s) => acc + s.saldo_pendiente, 0)
    return {
      totalFacturado,
      totalAnticipo,
      totalRetencion,
      totalPagado,
      totalPendiente,
      netoCobrar: totalFacturado - totalAnticipo - totalRetencion,
    }
  }, [estimaciones, anticipos, retenciones, saldos])

  const ESTADO_ESTIMACION_LABELS: Record<EstadoEstimacion, string> = {
    BORRADOR: 'Borrador',
    ENVIADA: 'Enviada',
    APROBADA: 'Aprobada',
    PAGADA: 'Pagada',
    RECHAZADA: 'Rechazada',
  }

  const TIPO_ANTICIPO_LABELS: Record<TipoAnticipo, string> = {
    ANTICIPO_MOVILIZACION: 'Anticipo de movilización',
    ANTICIPO_MATERIALES: 'Anticipo de materiales',
    ANTICIPO_EQUIPO: 'Anticipo de equipo',
  }

  const TIPO_RETENCION_LABELS: Record<TipoRetencion, string> = {
    RETENCION_GARANTIA: 'Retención de garantía',
    RETENCION_IMPUESTOS: 'Retención de impuestos',
    RETENCION_OTROS: 'Retención otros',
  }

  // =========================================================================
  // Render
  // =========================================================================

  const tabs: { id: string; label: string; icono: string }[] = [
    { id: 'estimaciones', label: 'Estimaciones', icono: '📋' },
    { id: 'anticipos', label: 'Anticipos', icono: '💰' },
    { id: 'retenciones', label: 'Retenciones', icono: '↘️' },
    { id: 'saldos', label: 'Saldo por cobrar', icono: '💵' },
  ]

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Estimaciones y cobros</h1>
          <p className="text-slate-500 text-sm">
            Estimaciones periódicas, anticipos, retenciones y saldo por cobrar por obra.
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
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Total facturado</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(resumen.totalFacturado)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Total anticipos</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(resumen.totalAnticipo)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Total retenciones</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(resumen.totalRetencion)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Neto a cobrar</div>
          <div className="text-2xl font-bold text-teal-700">{formatCurrency(resumen.netoCobrar)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Total pagado</div>
          <div className="text-2xl font-bold text-emerald-700">{formatCurrency(resumen.totalPagado)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Saldo pendiente</div>
          <div className={`text-2xl font-bold ${resumen.totalPendiente > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {formatCurrency(resumen.totalPendiente)}
          </div>
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex gap-1 overflow-x-auto pb-1 border-b border-slate-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-all ${
              activeTab === tab.id
                ? 'bg-teal-50 text-teal-700 border-teal-500'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 border-transparent'
            }`}
          >
            {tab.icono} {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {/* ESTIMACIONES */}
        {activeTab === 'estimaciones' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                📋 Nueva estimación periódica
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Número estimación
                  </label>
                  <input
                    type="text"
                    value={estForm.numero_estimacion}
                    onChange={(e) => setEstForm({ ...estForm, numero_estimacion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="EST-001"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Periodo inicio
                  </label>
                  <input
                    type="date"
                    value={estForm.periodo_inicio}
                    onChange={(e) => setEstForm({ ...estForm, periodo_inicio: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Periodo fin
                  </label>
                  <input
                    type="date"
                    value={estForm.periodo_fin}
                    onChange={(e) => setEstForm({ ...estForm, periodo_fin: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha emisión
                  </label>
                  <input
                    type="date"
                    value={estForm.fecha_emision}
                    onChange={(e) => setEstForm({ ...estForm, fecha_emision: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto estimado (Q)
                  </label>
                  <input
                    type="number"
                    value={estForm.monto_estimado}
                    onChange={(e) => setEstForm({ ...estForm, monto_estimado: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto anticipo (Q)
                  </label>
                  <input
                    type="number"
                    value={estForm.monto_anticipo}
                    onChange={(e) => setEstForm({ ...estForm, monto_anticipo: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto retención (Q)
                  </label>
                  <input
                    type="number"
                    value={estForm.monto_retencion}
                    onChange={(e) => setEstForm({ ...estForm, monto_retencion: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={estForm.estado}
                    onChange={(e) => setEstForm({ ...estForm, estado: e.target.value as EstadoEstimacion })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    {Object.entries(ESTADO_ESTIMACION_LABELS).map(([key, label]) => (
                      <option key={key} value={key as EstadoEstimacion}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-full sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Observaciones
                  </label>
                  <input
                    type="text"
                    value={estForm.observaciones}
                    onChange={(e) => setEstForm({ ...estForm, observaciones: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Observaciones de la estimación"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarEstimacion}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar estimación'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={estimaciones as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'numero_estimacion',
                    header: 'Número',
                    width: 110,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'periodo_inicio',
                    header: 'Inicio',
                    width: 100,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'periodo_fin',
                    header: 'Fin',
                    width: 100,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'monto_estimado',
                    header: 'Monto estimado (Q)',
                    width: 120,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'monto_anticipo',
                    header: 'Anticipo (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'monto_retencion',
                    header: 'Retención (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'monto_neto_pagar',
                    header: 'Neto a pagar (Q)',
                    width: 120,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'estado',
                    header: 'Estado',
                    width: 110,
                    render: (v, row) => {
                      const e = row as unknown as EstimacionPeriodica
                      const color =
                        e.estado === 'APROBADA'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : e.estado === 'PAGADA'
                          ? 'text-emerald-600 bg-emerald-100 border-emerald-200'
                          : e.estado === 'RECHAZADA'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : e.estado === 'ENVIADA'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-slate-700 bg-slate-50 border-slate-200'
                      return (
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}
                          >
                            {ESTADO_ESTIMACION_LABELS[e.estado]}
                          </span>
                          {puedeEditar && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCambiarEstadoEstimacion(
                                  e.id,
                                  e.estado === 'APROBADA' ? 'PAGADA' : 'APROBADA',
                                )
                              }
                              className="text-[10px] text-teal-600 hover:text-teal-800 underline decoration-1"
                            >
                              Cambiar estado
                            </button>
                          )}
                        </div>
                      )
                    },
                  },
                ]}
                emptyMessage="No hay estimaciones registradas"
                emptyIcon="📋"
                maxHeight={400}
              />
            </div>

            {/* Detalle de estimación seleccionada */}
            {estSelId && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="p-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    Detalle de estimación {estSelId}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEstSelId(null)}
                    className="text-[10px] text-slate-500 hover:text-slate-700"
                  >
                    Cerrar
                  </button>
                </div>
                <div className="p-4">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Detalles por renglón</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="col-span-full sm:col-span-2 lg:col-span-3">
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Renglón
                      </label>
                      <select
                        value={detForm.proyecto_renglon_id}
                        onChange={(e) =>
                          setDetForm({ ...detForm, proyecto_renglon_id: e.target.value })
                        }
                        className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                      >
                        <option value="">Seleccionar renglón</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Cantidad ejecutada
                      </label>
                      <input
                        type="number"
                        value={detForm.cantidad_ejecutada}
                        onChange={(e) =>
                          setDetForm({ ...detForm, cantidad_ejecutada: Number(e.target.value) || 0 })
                        }
                        className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                        step="0.0001"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Cantidad presupuestada
                      </label>
                      <input
                        type="number"
                        value={detForm.cantidad_presupuestada}
                        onChange={(e) =>
                          setDetForm({ ...detForm, cantidad_presupuestada: Number(e.target.value) || 0 })
                        }
                        className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                        step="0.0001"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Precio unitario (Q)
                      </label>
                      <input
                        type="number"
                        value={detForm.precio_unitario}
                        onChange={(e) =>
                          setDetForm({ ...detForm, precio_unitario: Number(e.target.value) || 0 })
                        }
                        className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                        step="0.0001"
                      />
                    </div>
                    <div className="col-span-full sm:col-span-2 lg:col-span-4">
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Observaciones
                      </label>
                      <input
                        type="text"
                        value={detForm.observaciones}
                        onChange={(e) => setDetForm({ ...detForm, observaciones: e.target.value })}
                        className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                        placeholder="Observaciones del detalle"
                      />
                    </div>
                    <div className="flex items-end lg:col-span-2">
                      <button
                        type="button"
                        onClick={handleGuardarDetalle}
                        disabled={guardando || !estSelId || !puedeEditar}
                        className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                          guardando
                            ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                            : !puedeEditar
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-teal-700 text-white hover:bg-teal-800'
                        }`}
                      >
                        {guardando ? 'Guardando…' : 'Agregar detalle'}
                      </button>
                    </div>
                  </div>
                  <DataTable
                    data={detallesEstimacion as unknown as Record<string, unknown>[]}
                    keyField="id"
                    columns={[
                      {
                        key: 'proyecto_renglon_id',
                        header: 'Renglón',
                        minWidth: 150,
                        render: (v) => String(v ?? '—'),
                      },
                      {
                        key: 'cantidad_ejecutada',
                        header: 'Cant. ejecutada',
                        width: 120,
                        align: 'right',
                        render: (v) => formatNumber(v as number, 4),
                      },
                      {
                        key: 'cantidad_presupuestada',
                        header: 'Cant. presupuestada',
                        width: 130,
                        align: 'right',
                        render: (v) => formatNumber(v as number, 4),
                      },
                      {
                        key: 'precio_unitario',
                        header: 'Precio unitario (Q)',
                        width: 120,
                        align: 'right',
                        render: (v) => formatCurrency(v as number),
                      },
                      {
                        key: 'subtotal',
                        header: 'Subtotal (Q)',
                        width: 110,
                        align: 'right',
                        render: (v) => formatCurrency(v as number),
                      },
                    ]}
                    emptyMessage="No hay detalles para esta estimación"
                    emptyIcon="📄"
                    maxHeight={300}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* ANTICIPOS */}
        {activeTab === 'anticipos' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                💰 Nuevo anticipo
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tipo
                  </label>
                  <select
                    value={antForm.tipo}
                    onChange={(e) => setAntForm({ ...antForm, tipo: e.target.value as TipoAnticipo })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    {Object.entries(TIPO_ANTICIPO_LABELS).map(([key, label]) => (
                      <option key={key} value={key as TipoAnticipo}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto (Q)
                  </label>
                  <input
                    type="number"
                    value={antForm.monto}
                    onChange={(e) => setAntForm({ ...antForm, monto: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={antForm.fecha}
                    onChange={(e) => setAntForm({ ...antForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Número documento
                  </label>
                  <input
                    type="text"
                    value={antForm.numero_documento}
                    onChange={(e) => setAntForm({ ...antForm, numero_documento: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Factura o recibo"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    value={antForm.descripcion}
                    onChange={(e) => setAntForm({ ...antForm, descripcion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Descripción del anticipo"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={antForm.estado}
                    onChange={(e) =>
                      setAntForm({ ...antForm, estado: e.target.value as 'ACTIVO' | 'AMORTIZADO' | 'ANULADO' })
                    }
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="ACTIVO">Activo</option>
                    <option value="AMORTIZADO">Amortizado</option>
                    <option value="ANULADO">Anulado</option>
                  </select>
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarAnticipo}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar anticipo'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={anticipos as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'tipo',
                    header: 'Tipo',
                    width: 140,
                    render: (v) => TIPO_ANTICIPO_LABELS[v as TipoAnticipo] ?? String(v),
                  },
                  {
                    key: 'monto',
                    header: 'Monto (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'numero_documento',
                    header: 'Documento',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'descripcion',
                    header: 'Descripción',
                    minWidth: 160,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'estado',
                    header: 'Estado',
                    width: 100,
                    render: (v) => {
                      const ev = v as string
                      const color =
                        ev === 'ACTIVO'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : ev === 'AMORTIZADO'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-rose-700 bg-rose-50 border-rose-200'
                      return (
                        <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                          {ev}
                        </span>
                      )
                    },
                  },
                ]}
                emptyMessage="No hay anticipos registrados"
                emptyIcon="💰"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* RETENCIONES */}
        {activeTab === 'retenciones' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                ↘️ Nueva retención
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tipo
                  </label>
                  <select
                    value={retForm.tipo}
                    onChange={(e) => setRetForm({ ...retForm, tipo: e.target.value as TipoRetencion })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    {Object.entries(TIPO_RETENCION_LABELS).map(([key, label]) => (
                      <option key={key} value={key as TipoRetencion}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto (Q)
                  </label>
                  <input
                    type="number"
                    value={retForm.monto}
                    onChange={(e) => setRetForm({ ...retForm, monto: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={retForm.fecha}
                    onChange={(e) => setRetForm({ ...retForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Número documento
                  </label>
                  <input
                    type="text"
                    value={retForm.numero_documento}
                    onChange={(e) => setRetForm({ ...retForm, numero_documento: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Factura o recibo"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    value={retForm.descripcion}
                    onChange={(e) => setRetForm({ ...retForm, descripcion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Descripción de la retención"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={retForm.estado}
                    onChange={(e) =>
                      setRetForm({ ...retForm, estado: e.target.value as 'ACTIVA' | 'LIBERADA' | 'ANULADA' })
                    }
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="ACTIVA">Activa</option>
                    <option value="LIBERADA">Liberada</option>
                    <option value="ANULADA">Anulada</option>
                  </select>
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarRetencion}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar retención'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={retenciones as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'tipo',
                    header: 'Tipo',
                    width: 140,
                    render: (v) => TIPO_RETENCION_LABELS[v as TipoRetencion] ?? String(v),
                  },
                  {
                    key: 'monto',
                    header: 'Monto (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'numero_documento',
                    header: 'Documento',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'descripcion',
                    header: 'Descripción',
                    minWidth: 160,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'estado',
                    header: 'Estado',
                    width: 100,
                    render: (v) => {
                      const ev = v as string
                      const color =
                        ev === 'ACTIVA'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : ev === 'LIBERADA'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : 'text-rose-700 bg-rose-50 border-rose-200'
                      return (
                        <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                          {ev}
                        </span>
                      )
                    },
                  },
                ]}
                emptyMessage="No hay retenciones registradas"
                emptyIcon="↘️"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* SALDOS POR COBRAR */}
        {activeTab === 'saldos' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                💵 Nuevo saldo por cobrar
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estimación
                  </label>
                  <select
                    value={salForm.estimacion_id ?? ''}
                    onChange={(e) =>
                      setSalForm({
                        ...salForm,
                        estimacion_id: e.target.value || undefined,
                      })
                    }
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="">Sin estimación asociada</option>
                    {estimaciones.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.numero_estimacion} · {formatDate(e.periodo_inicio)} al {formatDate(e.periodo_fin)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto facturado (Q)
                  </label>
                  <input
                    type="number"
                    value={salForm.monto_facturado}
                    onChange={(e) => setSalForm({ ...salForm, monto_facturado: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Monto pagado (Q)
                  </label>
                  <input
                    type="number"
                    value={salForm.monto_pagado}
                    onChange={(e) => setSalForm({ ...salForm, monto_pagado: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha vencimiento
                  </label>
                  <input
                    type="date"
                    value={salForm.fecha_vencimiento ?? ''}
                    onChange={(e) => setSalForm({ ...salForm, fecha_vencimiento: e.target.value || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={salForm.estado}
                    onChange={(e) =>
                      setSalForm({ ...salForm, estado: e.target.value as 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' })
                    }
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="PENDIENTE">Pendiente</option>
                    <option value="PARCIAL">Parcial</option>
                    <option value="PAGADO">Pagado</option>
                    <option value="VENCIDO">Vencido</option>
                  </select>
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarSaldo}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar saldo'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={saldos as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'estimacion_id',
                    header: 'Estimación',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'monto_facturado',
                    header: 'Facturado (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'monto_pagado',
                    header: 'Pagado (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'saldo_pendiente',
                    header: 'Pendiente (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'fecha_vencimiento',
                    header: 'Vencimiento',
                    width: 110,
                    render: (v) => (v as string) ? formatDate(v as string) : '—',
                  },
                  {
                    key: 'estado',
                    header: 'Estado',
                    width: 100,
                    render: (v) => {
                      const ev = v as string
                      const color =
                        ev === 'PAGADO'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : ev === 'VENCIDO'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : ev === 'PARCIAL'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-slate-700 bg-slate-50 border-slate-200'
                      return (
                        <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                          {ev}
                        </span>
                      )
                    },
                  },
                ]}
                emptyMessage="No hay saldos por cobrar registrados"
                emptyIcon="💵"
                maxHeight={400}
              />
            </div>
          </>
        )}
      </div>

      {cargando && <p className="text-[10px] text-teal-600 animate-pulse">Cargando estimaciones…</p>}
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  )
}
