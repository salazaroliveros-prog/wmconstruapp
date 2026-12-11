/**
 * CotizacionesPage - Gestión de cotizaciones.
 * Permite crear cotizaciones vinculadas a proyecto, presupuesto y cliente.
 * Estados: BORRADOR → ENVIADA → APROBADA / RECHAZADA / VENCIDA.
 * Al aprobarse, el proyecto pasa a MODO_EJECUCION y sus renglones se activan.
 * Persistencia en AlmacenConstruccionOffline (localStorage + Firestore).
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
import { formatCurrency, formatDate } from '../lib/format'
import type {
  Cotizacion,
  CotizacionEstado,
  Presupuesto,
  Proyecto,
  ProyectoEstado,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// CotizacionesPage
// =========================================================================

export default function CotizacionesPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([])
  const [clientes, setClientes] = useState<Array<{ id: string; nombre_razon_social: string }>>([])
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [formData, setFormData] = useState<Partial<Cotizacion>>({})
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState(false)
  const [aprobando, setAprobando] = useState<string | null>(null)

  // =========================================================================
  // Carga de datos
  // =========================================================================

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    try {
      const pid = proyectoIdFromUrl
      if (pid) {
        const p = await almacenConstruccionOffline.obtenerProyectoPorId(pid)
        setProyecto(p ?? null)
        if (p) {
          const pres = await almacenConstruccionOffline.obtenerPresupuestos(pid)
          setPresupuestos(pres)
          const cots = await almacenConstruccionOffline.obtenerCotizaciones(pid)
          setCotizaciones(cots)

          // Cargar clientes únicos de los presupuestos/proyecto
          const cli = await almacenConstruccionOffline.obtenerClientes()
          setClientes(cli.map((c) => ({ id: c.id, nombre_razon_social: c.nombre_razon_social })))
        }
      }
    } catch {
      setProyecto(null)
      setPresupuestos([])
      setClientes([])
      setCotizaciones([])
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Estados de cotización
  // =========================================================================

  const ESTADO_OPTIONS: { value: CotizacionEstado; label: string; color: string }[] = [
    { value: 'BORRADOR', label: 'Borrador', color: 'text-slate-700 bg-slate-100 border-slate-200' },
    { value: 'ENVIADA', label: 'Enviada', color: 'text-blue-700 bg-blue-50 border-blue-200' },
    { value: 'APROBADA', label: 'Aprobada', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { value: 'RECHAZADA', label: 'Rechazada', color: 'text-rose-700 bg-rose-50 border-rose-200' },
    { value: 'VENCIDA', label: 'Vencida', color: 'text-amber-700 bg-amber-50 border-amber-200' },
  ]

  const getEstadoColor = (estado: CotizacionEstado) =>
    ESTADO_OPTIONS.find((o) => o.value === estado)?.color || 'text-slate-700 bg-slate-100 border-slate-200'

  // =========================================================================
  // Validación
  // =========================================================================

  const validarFormulario = (data: Partial<Cotizacion>): Record<string, string> => {
    const e: Record<string, string> = {}
    if (!data.numero_cotizacion?.trim()) e.numero_cotizacion = 'El número de cotización es obligatorio.'
    if (!data.presupuesto_id) e.presupuesto_id = 'Selecciona un presupuesto.'
    if (!data.cliente_id) e.cliente_id = 'Selecciona un cliente.'
    if (!data.fecha_emision) e.fecha_emision = 'La fecha de emisión es obligatoria.'
    if (!data.estado) e.estado = 'Selecciona un estado.'
    return e
  }

  const handleInputChange = (key: keyof Cotizacion, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  const handleSelectChange = (key: keyof Cotizacion, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  // =========================================================================
  // Guardado de cotización
  // =========================================================================

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validarFormulario(formData)
    if (Object.keys(errs).length > 0) {
      setErrores(errs)
      return
    }
    setEnvio(true)
    try {
      const now = new Date().toISOString()
      const cotizacion: Cotizacion = {
        id: `cot-${Date.now()}`,
        numero_cotizacion: formData.numero_cotizacion!.trim(),
        proyecto_id: proyectoIdFromUrl!,
        presupuesto_id: formData.presupuesto_id!,
        cliente_id: formData.cliente_id!,
        fecha_emision: formData.fecha_emision!,
        dias_validez: formData.dias_validez ? Number(formData.dias_validez) : 15,
        condiciones_pago: formData.condiciones_pago?.trim() || undefined,
        notas_alcance: formData.notas_alcance?.trim() || undefined,
        estado: formData.estado!,
        fecha_aprobacion: formData.estado === 'APROBADA' ? now : undefined,
        created_at: now,
        updated_at: now,
      }
      await almacenConstruccionOffline.guardarCotizacion(cotizacion)
      setCotizaciones((prev) => [cotizacion, ...prev])
      setFormAbierto(false)
      setFormData({})
      setErrores({})
      setEnvio(false)

      // Si se aprueba, activar modo ejecución
      if (cotizacion.estado === 'APROBADA' && proyecto) {
        await activarModoEjecucion(proyecto.id, cotizacion.presupuesto_id)
      }

      navigate(`/projects/${proyectoIdFromUrl}`)
    } catch {
      setEnvio(false)
    }
  }

  // =========================================================================
  // Activar modo ejecución (regla de negocio del instructivo)
  // =========================================================================

  const activarModoEjecucion = async (proyectoId: string, presupuestoId: string) => {
    // 1. Cambiar proyecto a EN_EJECUCION
    await almacenConstruccionOffline.actualizarEstadoProyecto(proyectoId, 'EN_EJECUCION')

    // 2. Cambiar todos los renglones del presupuesto a ACTIVO
    const renglones = await almacenConstruccionOffline.obtenerRenglones(proyectoId)
    for (const r of renglones) {
      if (r.presupuesto_id === presupuestoId) {
        const actualizado = {
          ...r,
          estado_ejecucion: 'ACTIVO' as const,
          updated_at: new Date().toISOString(),
        }
        await almacenConstruccionOffline.guardarRenglon(actualizado)
      }
    }

    // Recargar datos
    setProyecto((p) => (p ? { ...p, estado: 'EN_EJECUCION' as ProyectoEstado } : null))
    const cots = await almacenConstruccionOffline.obtenerCotizaciones(proyectoId)
    setCotizaciones(cots)
  }

  // =========================================================================
  // Cambiar estado de cotización existente
  // =========================================================================

  const cambiarEstado = async (cotizacion: Cotizacion, nuevoEstado: CotizacionEstado) => {
    setAprobando(cotizacion.id)
    try {
      const actualizada: Cotizacion = {
        ...cotizacion,
        estado: nuevoEstado,
        fecha_aprobacion: nuevoEstado === 'APROBADA' ? new Date().toISOString() : cotizacion.fecha_aprobacion,
        updated_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarCotizacion(actualizada)
      setCotizaciones((prev) => prev.map((c) => (c.id === cotizacion.id ? actualizada : c)))

      // Si se aprueba, activar modo ejecución
      if (nuevoEstado === 'APROBADA' && proyecto) {
        await activarModoEjecucion(proyecto.id, actualizada.presupuesto_id)
      }

      setAprobando(null)
    } catch {
      setAprobando(null)
    }
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const presupuestoSeleccionado = presupuestos.find((p) => p.id === formData.presupuesto_id)
  const clienteSeleccionado = clientes.find((c) => c.id === formData.cliente_id)

  const totalCotizaciones = cotizaciones.length
  const aprobadas = cotizaciones.filter((c) => c.estado === 'APROBADA').length
  const enEjecucion = proyecto?.estado === 'EN_EJECUCION'

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando cotizaciones…</p>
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
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
            <h1 className="text-lg font-bold text-slate-900">Cotizaciones</h1>
            <p className="text-xs text-slate-500">
              Propuestas comerciales vinculadas a cliente y proyecto · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-lg px-2 py-1 text-[10px] font-bold border ${
            enEjecucion
              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
              : 'text-slate-700 bg-slate-100 border-slate-200'
          }`}>
            {enEjecucion ? 'MODO EJECUCIÓN' : 'Presupuesto'}
          </span>
          <button
            type="button"
            onClick={() => setFormAbierto(true)}
            disabled={enEjecucion}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              enEjecucion
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {enEjecucion ? 'Modo activo' : '+ Nueva cotización'}
          </button>
        </div>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric label="Total cotizaciones" value={totalCotizaciones.toString()} trendColor="neutral" icon="📋" />
        <CompactMetric label="Aprobadas" value={aprobadas.toString()} trendColor="success" icon="✅" />
        <CompactMetric label="Presupuesto" value={presupuestoSeleccionado ? formatCurrency(presupuestoSeleccionado.precio_venta_total) : 'Q 0.00'} trendColor="neutral" icon="Q" />
        <CompactMetric label="Estado proyecto" value={proyecto.estado} trendColor={enEjecucion ? 'success' : 'neutral'} icon="🏗️" />
      </div>

      {/* Formulario de nueva cotización */}
      {formAbierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm"
          onClick={() => setFormAbierto(false)}
        >
          <div
            className="fixed inset-0 z-50 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
              <form
                onSubmit={handleSubmit}
                className="w-full max-w-md rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-6 shadow-lg"
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900">Nueva cotización</h2>
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Cerrar"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Número de cotización
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.numero_cotizacion ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.numero_cotizacion ?? ''}
                      onChange={(e) => handleInputChange('numero_cotizacion', e.target.value)}
                      placeholder="COT-2026-001"
                    />
                    {errores.numero_cotizacion && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.numero_cotizacion}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Cliente
                    </label>
                    <select
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.cliente_id ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.cliente_id ?? ''}
                      onChange={(e) => handleSelectChange('cliente_id', e.target.value)}
                    >
                      <option value="">Seleccionar cliente</option>
                      {clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre_razon_social}
                        </option>
                      ))}
                    </select>
                    {errores.cliente_id && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.cliente_id}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Presupuesto
                    </label>
                    <select
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.presupuesto_id ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.presupuesto_id ?? ''}
                      onChange={(e) => handleSelectChange('presupuesto_id', e.target.value)}
                    >
                      <option value="">Seleccionar presupuesto</option>
                      {presupuestos.map((p) => (
                        <option key={p.id} value={p.id}>
                          Versión {p.version} · {formatCurrency(p.precio_venta_total)}
                        </option>
                      ))}
                    </select>
                    {errores.presupuesto_id && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.presupuesto_id}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Fecha de emisión
                    </label>
                    <input
                      type="date"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.fecha_emision ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.fecha_emision ?? ''}
                      onChange={(e) => handleInputChange('fecha_emision', e.target.value)}
                    />
                    {errores.fecha_emision && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.fecha_emision}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Días de validez
                      </label>
                      <input
                        type="number"
                        min="1"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.dias_validez ?? ''}
                        onChange={(e) => setFormData((prev) => ({ ...prev, dias_validez: Number(e.target.value) || 15 }))}
                        placeholder="15"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Estado
                      </label>
                      <select
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.estado ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.estado ?? ''}
                        onChange={(e) => handleSelectChange('estado', e.target.value as CotizacionEstado)}
                      >
                        {ESTADO_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      {errores.estado && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.estado}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Condiciones de pago
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.condiciones_pago ?? ''}
                      onChange={(e) => handleInputChange('condiciones_pago', e.target.value)}
                      placeholder="50% anticipo, 50% contra entrega"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Notas de alcance
                    </label>
                    <textarea
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.notas_alcance ?? ''}
                      onChange={(e) => handleInputChange('notas_alcance', e.target.value)}
                      placeholder="Alcance de la cotización"
                      rows={2}
                    />
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    disabled={envio}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={envio}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    {envio ? 'Guardando…' : 'Crear cotización'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de cotizaciones */}
      <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm">
        <DataTable
          data={cotizaciones as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'numero_cotizacion', header: 'Número', width: 120 },
            { key: 'fecha_emision', header: 'Emisión', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
            { key: 'cliente_id', header: 'Cliente', minWidth: 150, render: (v, row) => {
              const c = clientes.find((cl) => cl.id === String(v))
              return c ? c.nombre_razon_social : String(v ?? '—')
            }},
            { key: 'presupuesto_id', header: 'Presupuesto', width: 120, render: (v, row) => {
              const p = presupuestos.find((pr) => pr.id === String(v))
              return p ? `V${p.version} · ${formatCurrency(p.precio_venta_total)}` : String(v ?? '—')
            }},
            { key: 'dias_validez', header: 'Validez (días)', width: 100, align: 'center' },
            { key: 'estado', header: 'Estado', width: 100, align: 'center', render: (v) => {
              const estado = String(v ?? 'BORRADOR') as CotizacionEstado
              const color = getEstadoColor(estado)
              const label = ESTADO_OPTIONS.find((o) => o.value === estado)?.label ?? estado
              return (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                  {label}
                </span>
              )
            }},
            { key: 'fecha_aprobacion', header: 'Aprobación', width: 110, align: 'center', render: (v) => formatDate(String(v ?? '—')) },
          ]}
          emptyMessage="No hay cotizaciones registradas aún."
          emptyIcon="📋"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      {/* Acciones rápidas para cambiar estado */}
      {cotizaciones.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Cambiar estado de cotización</h2>
          <p className="text-xs text-slate-500 mb-3">
            Al aprobar una cotización, el proyecto entra automáticamente en Modo Ejecución y sus renglones se activan.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {cotizaciones.map((c) => {
              const puedeAprobar = c.estado === 'BORRADOR' || c.estado === 'ENVIADA'
              const puedeRechazar = c.estado === 'BORRADOR' || c.estado === 'ENVIADA'
              return (
                <div key={c.id} className="border border-slate-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-900">{c.numero_cotizacion}</p>
                  <p className="text-[10px] text-slate-500 mb-2">
                    {c.estado === 'APROBADA' ? 'Ya aprobada - Modo ejecución activado' : c.estado}
                  </p>
                  <div className="flex gap-2">
                    {puedeAprobar && (
                      <button
                        type="button"
                        onClick={() => cambiarEstado(c, 'APROBADA')}
                        disabled={aprobando === c.id}
                        className={`flex-1 rounded border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          aprobando === c.id
                            ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {aprobando === c.id ? 'Aprobando…' : 'Aprobar'}
                      </button>
                    )}
                    {puedeRechazar && c.estado !== 'APROBADA' && (
                      <button
                        type="button"
                        onClick={() => cambiarEstado(c, 'RECHAZADA')}
                        disabled={aprobando === c.id}
                        className={`flex-1 rounded border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          aprobando === c.id
                            ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        Rechazar
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-400 text-right mt-2">
        GTQ · Regla: Aprobar cotización → Proyecto EN_EJECUCION → Renglones ACTIVO
      </div>
    </div>
  )
}
