/**
 * ContratosPage - Gestión de contratos de personal.
 * Crea contratos vinculando trabajador + proyecto + plantilla de contrato.
 * Estados: VIGENTE, FINALIZADO, RESCINDIDO.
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
  ContratoPersonal,
  EstadoContrato,
  Personal,
  Proyecto,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// Plantillas de contrato predefinidas (sin depender de store de plantillas)
const ESTADOS_CONTRATO: EstadoContrato[] = ['VIGENTE', 'FINALIZADO', 'RESCINDIDO']

const PLANTILLAS_CONTRATO: { id: string; nombre_plantilla: string; descripcion: string }[] = [
  {
    id: 'tpl-obrero',
    nombre_plantilla: 'Contrato Obrero General',
    descripcion: 'Para labores de albañilería, carga y descarga, limpieza de obra.',
  },
  {
    id: 'tpl-especialista',
    nombre_plantilla: 'Contrato Especialista',
    descripcion: 'Para carpintería, electricidad, plomería, pintura.',
  },
  {
    id: 'tpl-encargado',
    nombre_plantilla: 'Contrato Encargado de Obra',
    descripcion: 'Supervisión de cuadrillas y control de avance.',
  },
]

// =========================================================================
// ContratosPage
// =========================================================================

export default function ContratosPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [personal, setPersonal] = useState<Personal[]>([])
  const [contratos, setContratos] = useState<ContratoPersonal[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [formData, setFormData] = useState<Partial<ContratoPersonal>>({})
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState(false)
  const [filtroEstado, setFiltroEstado] = useState<EstadoContrato | ''>('')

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
        const pers = await almacenConstruccionOffline.obtenerPersonal()
        setPersonal(pers.filter((per) => per.estado === 'ACTIVO'))
        const cts = await almacenConstruccionOffline.obtenerContratos(pid)
        setContratos(cts)
      }
    } catch {
      setProyecto(null)
      setPersonal([])
      setContratos([])
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Filtros y métricas
  // =========================================================================

  const contratosFiltrados = useMemo(() => {
    return contratos.filter((c) => {
      const coincideEstado = !filtroEstado || c.estado === filtroEstado
      return coincideEstado
    })
  }, [contratos, filtroEstado])

  const totalVigentes = contratos.filter((c) => c.estado === 'VIGENTE').length
  const totalFinalizados = contratos.filter((c) => c.estado === 'FINALIZADO').length
  const totalRescindidos = contratos.filter((c) => c.estado === 'RESCINDIDO').length

  // =========================================================================
  // Validación
  // =========================================================================

  const validarFormulario = (data: Partial<ContratoPersonal>): Record<string, string> => {
    const e: Record<string, string> = {}
    if (!data.codigo_contrato?.trim()) e.codigo_contrato = 'El código de contrato es obligatorio.'
    if (!data.personal_id) e.personal_id = 'Selecciona un trabajador.'
    if (!data.proyecto_id) e.proyecto_id = 'Selecciona un proyecto.'
    if (!data.puesto_asignado?.trim()) e.puesto_asignado = 'El puesto asignado es obligatorio.'
    if (!data.salario_diario_pactado || Number(data.salario_diario_pactado) <= 0)
      e.salario_diario_pactado = 'El salario diario pactado debe ser mayor a 0.'
    if (!data.fecha_inicio) e.fecha_inicio = 'La fecha de inicio es obligatoria.'
    if (!data.estado) e.estado = 'Selecciona un estado.'
    return e
  }

  const handleInputChange = (key: keyof ContratoPersonal, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  const handleSelectChange = (key: keyof ContratoPersonal, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  // =========================================================================
  // Guardado de contrato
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
      const contrato: ContratoPersonal = {
        id: `ctr-${Date.now()}`,
        codigo_contrato: formData.codigo_contrato!.trim(),
        personal_id: formData.personal_id!,
        proyecto_id: formData.proyecto_id ?? proyectoIdFromUrl!,
        plantilla_contrato_id: formData.plantilla_contrato_id || undefined,
        puesto_asignado: formData.puesto_asignado!.trim(),
        salario_diario_pactado: Number(formData.salario_diario_pactado),
        bonificacion_diaria: Number(formData.bonificacion_diaria ?? 0),
        fecha_inicio: formData.fecha_inicio!,
        fecha_fin_estimada: formData.fecha_fin_estimada || undefined,
        documento_generado_url: undefined,
        estado: formData.estado!,
        created_at: now,
        updated_at: now,
      }
      await almacenConstruccionOffline.guardarContrato(contrato)
      setContratos((prev) => [contrato, ...prev])
      setFormAbierto(false)
      setFormData({})
      setErrores({})
      setEnvio(false)
      navigate(`/projects/${proyectoIdFromUrl}`)
    } catch {
      setEnvio(false)
    }
  }

  // =========================================================================
  // Cambiar estado de contrato
  // =========================================================================

  const cambiarEstado = async (contrato: ContratoPersonal, nuevoEstado: EstadoContrato) => {
    try {
      const actualizado: ContratoPersonal = {
        ...contrato,
        estado: nuevoEstado,
        updated_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarContrato(actualizado)
      setContratos((prev) => prev.map((c) => (c.id === contrato.id ? actualizado : c)))
    } catch {
      // silencioso
    }
  }

  const ESTADO_BADGE: Record<EstadoContrato, string> = {
    VIGENTE: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    FINALIZADO: 'text-amber-700 bg-amber-50 border-amber-200',
    RESCINDIDO: 'text-rose-700 bg-rose-50 border-rose-200',
  }

  const personalMap = new Map(personal.map((p) => [p.id, p]))

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando contratos…</p>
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
            <h1 className="text-lg font-bold text-slate-900">Contratos de personal</h1>
            <p className="text-xs text-slate-500">
              Contratos vigentes, finalizados y rescindidos · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFormAbierto(true)}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
        >
          + Contrato
        </button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric label="Total contratos" value={contratos.length.toString()} trendColor="neutral" icon="📄" />
        <CompactMetric label="Vigentes" value={totalVigentes.toString()} trendColor="success" icon="✅" />
        <CompactMetric label="Finalizados" value={totalFinalizados.toString()} trendColor="neutral" icon="✅" />
        <CompactMetric label="Rescindidos" value={totalRescindidos.toString()} trendColor="neutral" icon="🚫" />
      </div>

      {/* Filtro de estado */}
      <div className="flex gap-3">
        <select
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as EstadoContrato | '')}
        >
          <option value="">Todos los estados</option>
          <option value="VIGENTE">Vigente</option>
          <option value="FINALIZADO">Finalizado</option>
          <option value="RESCINDIDO">Rescindido</option>
        </select>
      </div>

      {/* Formulario de nuevo contrato */}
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
                  <h2 className="text-lg font-bold text-slate-900">Nuevo contrato</h2>
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Cerrar"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Código de contrato
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.codigo_contrato ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.codigo_contrato ?? ''}
                      onChange={(e) => handleInputChange('codigo_contrato', e.target.value)}
                      placeholder="CTR-2026-001"
                    />
                    {errores.codigo_contrato && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.codigo_contrato}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Trabajador
                    </label>
                    <select
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.personal_id ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.personal_id ?? ''}
                      onChange={(e) => handleSelectChange('personal_id', e.target.value)}
                    >
                      <option value="">Seleccionar trabajador</option>
                      {personal.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombres} {p.apellidos} · {p.dpi}
                        </option>
                      ))}
                    </select>
                    {errores.personal_id && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.personal_id}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Plantilla de contrato
                    </label>
                    <select
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.plantilla_contrato_id ?? ''}
                      onChange={(e) => handleSelectChange('plantilla_contrato_id', e.target.value)}
                    >
                      <option value="">Ninguna (contrato manual)</option>
                      {PLANTILLAS_CONTRATO.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.nombre_plantilla} — {tpl.descripcion}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Puesto asignado
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.puesto_asignado ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.puesto_asignado ?? ''}
                      onChange={(e) => handleInputChange('puesto_asignado', e.target.value)}
                      placeholder="Albañil oficial"
                    />
                    {errores.puesto_asignado && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.puesto_asignado}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Salario diario pactado (Q)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.salario_diario_pactado ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.salario_diario_pactado ?? ''}
                        onChange={(e) => handleInputChange('salario_diario_pactado', e.target.value)}
                        placeholder="150.00"
                      />
                      {errores.salario_diario_pactado && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.salario_diario_pactado}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Bonificación diaria (Q)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.bonificacion_diaria ?? ''}
                        onChange={(e) =>
                          handleInputChange('bonificacion_diaria', e.target.value)
                        }
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Fecha de inicio
                      </label>
                      <input
                        type="date"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.fecha_inicio ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.fecha_inicio ?? ''}
                        onChange={(e) => handleInputChange('fecha_inicio', e.target.value)}
                      />
                      {errores.fecha_inicio && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.fecha_inicio}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Fecha fin estimada
                      </label>
                      <input
                        type="date"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.fecha_fin_estimada ?? ''}
                        onChange={(e) => handleInputChange('fecha_fin_estimada', e.target.value)}
                        placeholder=""
                      />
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
                      onChange={(e) => handleSelectChange('estado', e.target.value as EstadoContrato)}
                    >
                      <option value="VIGENTE">Vigente</option>
                      <option value="FINALIZADO">Finalizado</option>
                      <option value="RESCINDIDO">Rescindido</option>
                    </select>
                    {errores.estado && <p className="mt-1 text-[11px] text-rose-600">{errores.estado}</p>}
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
                    {envio ? 'Guardando…' : 'Crear contrato'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de contratos */}
      <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2">
          <p className="text-xs font-semibold text-slate-700">
            {contratosFiltrados.length} de {contratos.length} contrato(s)
          </p>
        </div>
        <DataTable
          data={contratosFiltrados as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'codigo_contrato', header: 'Código', width: 120 },
            { key: 'personal_id', header: 'Trabajador', minWidth: 160, render: (v, row) => {
              const p = personalMap.get(String(v))
              return p ? `${p.nombres} ${p.apellidos}` : String(v ?? '—')
            }},
            { key: 'puesto_asignado', header: 'Puesto', minWidth: 140 },
            { key: 'salario_diario_pactado', header: 'Salario diario (Q)', width: 130, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
            { key: 'fecha_inicio', header: 'Inicio', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
            { key: 'fecha_fin_estimada', header: 'Fin estimada', width: 110, align: 'center', render: (v) => formatDate(String(v ?? '—')) },
            { key: 'estado', header: 'Estado', width: 100, align: 'center', render: (v) => {
              const estado = String(v ?? 'VIGENTE') as EstadoContrato
              const color = ESTADO_BADGE[estado] || ESTADO_BADGE.VIGENTE
              return (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                  {estado}
                </span>
              )
            }},
          ]}
          emptyMessage="No hay contratos registrados aún."
          emptyIcon="📄"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      {/* Acciones rápidas por estado */}
      {contratos.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Cambiar estado de contrato</h2>
          <p className="text-xs text-slate-500 mb-3">
            Selecciona un contrato y su nuevo estado.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {contratosFiltrados.map((c) => {
              const p = personalMap.get(c.personal_id)
              return (
                <div key={c.id} className="border border-slate-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-900 truncate">{c.codigo_contrato}</p>
                  <p className="text-[10px] text-slate-500 mb-2">
                    {p ? `${p.nombres} ${p.apellidos}` : '—'}
                  </p>
                  <div className="flex gap-1">
                    {ESTADOS_CONTRATO.map((estado) => (
                      <button
                        key={estado}
                        type="button"
                        onClick={() => cambiarEstado(c, estado)}
                        disabled={c.estado === estado}
                        className={`flex-1 rounded border px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                          c.estado === estado
                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            : estado === 'VIGENTE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : estado === 'FINALIZADO'
                                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {estado}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-400 text-right mt-2">
        GTQ · Estados: Vigente / Finalizado / Rescindido · Plantillas predefinidas
      </div>
    </div>
  )
}
