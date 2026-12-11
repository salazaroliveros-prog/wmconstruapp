/**
 * ProjectsPage - Listado y creación de proyectos.
 * Muestra los proyectos almacenados (localStorage + sincronización Firestore)
 * y permite crear nuevos proyectos con validación de campos obligatorios.
 */

import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { almacenConstruccionOffline } from '../persistence/construction-store'
import { formatCurrency, formatDate } from '../lib/format'
import { TIPOLOGIAS, type Proyecto, type ProyectoEstado } from '../domain/entities'
import { DEPARTMENTS } from '../domain/departments'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

type FormError = Record<string, string>

const ESTADO_OPTIONS: { value: ProyectoEstado; label: string }[] = [
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'COTIZADO', label: 'Cotizado' },
  { value: 'EN_EJECUCION', label: 'En ejecución' },
  { value: 'PAUSADO', label: 'Pausado' },
  { value: 'FINALIZADO', label: 'Finalizado' },
  { value: 'CANCELADO', label: 'Cancelado' },
]

export default function ProjectsPage() {
  const navigate = useNavigate()
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [formData, setFormData] = useState<Partial<Proyecto>>({})
  const [errores, setErrores] = useState<FormError>({})
  const [envio, setEnvio] = useState(false)

  const cargarProyectos = useCallback(async () => {
    setCargando(true)
    try {
      const lista = await almacenConstruccionOffline.obtenerProyectos()
      setProyectos(lista)
    } catch {
      setProyectos([])
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargarProyectos()
  }, [cargarProyectos])

  const totalProyectos = proyectos.length
  const enEjecucion = proyectos.filter((p) => p.estado === 'EN_EJECUCION').length
  const finalizados = proyectos.filter((p) => p.estado === 'FINALIZADO').length

  const validarFormulario = (data: Partial<Proyecto>): FormError => {
    const e: FormError = {}
    if (!data.nombre_proyecto?.trim()) e.nombre_proyecto = 'El nombre es obligatorio.'
    if (!data.codigo_proyecto?.trim()) e.codigo_proyecto = 'El código es obligatorio.'
    if (!data.municipio?.trim()) e.municipio = 'El municipio es obligatorio.'
    if (!data.departamento_id) e.departamento_id = 'Selecciona un departamento.'
    if (!data.tipologia) e.tipologia = 'Selecciona una tipología.'
    if (!data.estado) e.estado = 'Selecciona un estado.'
    return e
  }

  const handleInputChange = (key: keyof Proyecto, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  const handleSelectChange = (key: keyof Proyecto, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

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
      const proyecto: Proyecto = {
        id: `proj-${Date.now()}`,
        codigo_proyecto: formData.codigo_proyecto!.trim(),
        cliente_id: '',
        departamento_id: formData.departamento_id!,
        municipio: formData.municipio!.trim(),
        nombre_proyecto: formData.nombre_proyecto!.trim(),
        tipologia: formData.tipologia!,
        estado: formData.estado!,
        fecha_inicio_estimada: formData.fecha_inicio_estimada || undefined,
        fecha_inicio_real: undefined,
        fecha_fin_estimada: formData.fecha_fin_estimada || undefined,
        coordenadas_gps: undefined,
        direccion_exacta: undefined,
        porcentaje_indirectos: 0,
        porcentaje_utilidad: 0,
        porcentaje_imprevistos: 0,
        porcentaje_impuestos: 0,
        created_at: now,
        updated_at: now,
      }
      await almacenConstruccionOffline.guardarProyecto(proyecto)
      setProyectos((prev) => [proyecto, ...prev])
      setFormAbierto(false)
      setFormData({})
      setErrores({})
      setEnvio(false)
      navigate(`/projects/${proyecto.id}`)
    } catch {
      setEnvio(false)
    }
  }

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando proyectos…</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo style={{ width: 32, height: 32 }} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Proyectos</h1>
            <p className="text-xs text-slate-500">
              Portafolio de obras con trazabilidad, responsables y avance.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFormAbierto(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
        >
          + Nuevo proyecto
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric label="Total proyectos" value={totalProyectos.toString()} trendColor="neutral" icon="🏗️" />
        <CompactMetric label="En ejecución" value={enEjecucion.toString()} trendColor="warning" icon="🔧" />
        <CompactMetric label="Finalizados" value={finalizados.toString()} trendColor="success" icon="✅" />
        <CompactMetric label="Moneda" value="GTQ" trendColor="neutral" icon="Q" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <DataTable
          data={proyectos as unknown as Record<string, unknown>[]}
          keyField="id"
          onRowClick={(p) => navigate(`/projects/${p.id}`)}
          columns={[
            { key: 'codigo_proyecto', header: 'Código', width: 90 },
            { key: 'nombre_proyecto', header: 'Nombre del proyecto', minWidth: 200 },
            { key: 'municipio', header: 'Municipio', minWidth: 130 },
            { key: 'departamento_id', header: 'Departamento', minWidth: 130 },
            {
              key: 'tipologia',
              header: 'Tipología',
              width: 100,
              render: (v) => {
                const t = TIPOLOGIAS.find((tp) => tp.value === v)
                return t ? t.label : String(v ?? '—')
              },
            },
            {
              key: 'estado',
              header: 'Estado',
              width: 90,
              align: 'center',
              render: (v) => {
                const estado = String(v ?? 'BORRADOR') as ProyectoEstado
                const color =
                  estado === 'EN_EJECUCION'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : estado === 'FINALIZADO'
                      ? 'text-rose-700 bg-rose-50 border-rose-200'
                      : 'text-slate-700 bg-slate-100 border-slate-200'
                return (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                    {estado}
                  </span>
                )
              },
            },
            {
              key: 'created_at',
              header: 'Creado',
              width: 110,
              align: 'center',
              render: (v) => formatDate(String(v ?? '')),
            },
          ]}
          emptyMessage="No hay proyectos creados aún."
          emptyIcon="🏗️"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      {/* Modal de creación de proyecto */}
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
                className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900">Nuevo proyecto</h2>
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
                      Nombre del proyecto
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.nombre_proyecto ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.nombre_proyecto ?? ''}
                      onChange={(e) => handleInputChange('nombre_proyecto', e.target.value)}
                      placeholder="Ej. Puentes sobre el río Motagua"
                    />
                    {errores.nombre_proyecto && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.nombre_proyecto}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Código
                      </label>
                      <input
                        type="text"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.codigo_proyecto ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.codigo_proyecto ?? ''}
                        onChange={(e) => handleInputChange('codigo_proyecto', e.target.value)}
                        placeholder="PRY-001"
                      />
                      {errores.codigo_proyecto && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.codigo_proyecto}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Municipio
                      </label>
                      <input
                        type="text"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.municipio ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.municipio ?? ''}
                        onChange={(e) => handleInputChange('municipio', e.target.value)}
                        placeholder="Guatemala"
                      />
                      {errores.municipio && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.municipio}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Departamento
                      </label>
                      <select
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.departamento_id ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.departamento_id ?? ''}
                        onChange={(e) => handleSelectChange('departamento_id', e.target.value)}
                      >
                        <option value="">Seleccionar</option>
                        {DEPARTMENTS.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      {errores.departamento_id && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.departamento_id}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Tipología
                      </label>
                      <select
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.tipologia ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.tipologia ?? ''}
                        onChange={(e) => handleSelectChange('tipologia', e.target.value)}
                      >
                        <option value="">Seleccionar</option>
                        {TIPOLOGIAS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      {errores.tipologia && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.tipologia}</p>
                      )}
                    </div>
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
                      onChange={(e) => handleSelectChange('estado', e.target.value)}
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
                    className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                  >
                    {envio ? 'Guardando…' : 'Crear proyecto'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
