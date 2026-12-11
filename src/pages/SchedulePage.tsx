/**
 * SchedulePage - Cronograma programado vs ejecutado (FASE6).
 * Permite crear tareas de cronograma por proyecto y renglón,
 * comparar fechas programadas vs fechas reales, y mostrar el estado
 * de cada tarea (PROGRAMADA, EN_PROCESO, COMPLETADA, ATRASADA).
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
import { formatDate, formatNumber } from '../lib/format'
import { getInternalSession } from '../auth/internalAuth'
import { puedeEditarCronograma } from '../auth/rbac'
import DataTable from '../components/DataTable'
import type { CronogramaTarea, EstadoTareaCronograma, Proyecto, ProyectoRenglon } from '../domain/entities'

// =========================================================================
// Tipos internos
// =========================================================================

interface TareaForm {
  proyectoRenglonId: string
  tarea: string
  descripcion: string
  fechaInicioProgramada: string
  fechaFinProgramada: string
  duracionDiasProgramada: number
  estado: EstadoTareaCronograma
  porcentajeAvance: number
  responsable: string
}

const ESTADO_TAREA_OPTIONS: { value: EstadoTareaCronograma; label: string; color: string }[] = [
  { value: 'PROGRAMADA', label: 'Programada', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'EN_PROCESO', label: 'En proceso', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'COMPLETADA', label: 'Completada', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'ATRASADA', label: 'Atrasada', color: 'bg-rose-50 text-rose-700 border-rose-200' },
]

// =========================================================================
// SchedulePage
// =========================================================================

export default function SchedulePage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [renglones, setRenglones] = useState<ProyectoRenglon[]>([])
  const [tareas, setTareas] = useState<CronogramaTarea[]>([])

  const [tareaForm, setTareaForm] = useState<TareaForm>({
    proyectoRenglonId: '',
    tarea: '',
    descripcion: '',
    fechaInicioProgramada: new Date().toISOString().slice(0, 10),
    fechaFinProgramada: new Date().toISOString().slice(0, 10),
    duracionDiasProgramada: 1,
    estado: 'PROGRAMADA',
    porcentajeAvance: 0,
    responsable: '',
  })

  const [filtroEstado, setFiltroEstado] = useState<EstadoTareaCronograma | 'TODOS'>('TODOS')
  const [filtroRenglon, setFiltroRenglon] = useState<string>('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
          const rengs = await almacenConstruccionOffline.obtenerRenglones(pid)
          setRenglones(rengs)
          const ts = await almacenConstruccionOffline.obtenerCronogramaTareas(pid)
          setTareas(ts)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos del cronograma')
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Tareas filtradas y vista programado vs ejecutado
  // =========================================================================

  const tareasFiltradas = useMemo(() => {
    return tareas.filter((t) => {
      if (filtroEstado !== 'TODOS' && t.estado !== filtroEstado) return false
      if (filtroRenglon && t.proyecto_renglon_id !== filtroRenglon) return false
      return true
    })
  }, [tareas, filtroEstado, filtroRenglon])

  const resumenCronograma = useMemo(() => {
    const total = tareas.length
    const completadas = tareas.filter((t) => t.estado === 'COMPLETADA').length
    const atrasadas = tareas.filter((t) => t.estado === 'ATRASADA').length
    const enProceso = tareas.filter((t) => t.estado === 'EN_PROCESO').length
    const programadas = tareas.filter((t) => t.estado === 'PROGRAMADA').length
    const avancePromedio =
      total > 0
        ? Math.round((tareas.reduce((acc, t) => acc + t.porcentaje_avance, 0) / total) * 100) / 100
        : 0
    return { total, completadas, atrasadas, enProceso, programadas, avancePromedio }
  }, [tareas])

  // =========================================================================
  // Formulario de tarea
  // =========================================================================

  const handleInputChange = (key: keyof TareaForm, value: string | number) => {
    setTareaForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleGuardarTarea = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto activo')
      return
    }
    if (!tareaForm.tarea.trim()) {
      setError('La tarea es obligatoria')
      return
    }
    if (new Date(tareaForm.fechaFinProgramada) < new Date(tareaForm.fechaInicioProgramada)) {
      setError('La fecha de fin no puede ser anterior a la fecha de inicio')
      return
    }

    setGuardando(true)
    setError(null)
    try {
      const tarea: CronogramaTarea = {
        id: `cron-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        proyecto_renglon_id: tareaForm.proyectoRenglonId || undefined,
        tarea: tareaForm.tarea.trim(),
        descripcion: tareaForm.descripcion.trim() || undefined,
        fecha_inicio_programada: tareaForm.fechaInicioProgramada,
        fecha_fin_programada: tareaForm.fechaFinProgramada,
        duracion_dias_programada: Number(tareaForm.duracionDiasProgramada) || 1,
        estado: tareaForm.estado,
        porcentaje_avance: Math.max(0, Math.min(100, Number(tareaForm.porcentajeAvance) || 0)),
        responsable: tareaForm.responsable.trim() || undefined,
        dependencias: [],
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      }

      await almacenConstruccionOffline.guardarCronogramaTarea(tarea)
      setTareas((prev) => [tarea, ...prev])
      setTareaForm({
        proyectoRenglonId: '',
        tarea: '',
        descripcion: '',
        fechaInicioProgramada: new Date().toISOString().slice(0, 10),
        fechaFinProgramada: new Date().toISOString().slice(0, 10),
        duracionDiasProgramada: 1,
        estado: 'PROGRAMADA',
        porcentajeAvance: 0,
        responsable: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la tarea')
    } finally {
      setGuardando(false)
    }
  }

  const handleActualizarEstado = async (tareaId: string, nuevoEstado: EstadoTareaCronograma) => {
    const avance =
      nuevoEstado === 'COMPLETADA' ? 100 : nuevoEstado === 'ATRASADA' ? 0 : undefined
    const actualizacion: Partial<CronogramaTarea> = { estado: nuevoEstado }
    if (avance !== undefined) actualizacion.porcentaje_avance = avance
    if (nuevoEstado === 'EN_PROCESO' || nuevoEstado === 'COMPLETADA') {
      actualizacion.fecha_inicio_real = new Date().toISOString().slice(0, 10)
    }
    if (nuevoEstado === 'COMPLETADA') {
      actualizacion.fecha_fin_real = new Date().toISOString().slice(0, 10)
    }
    try {
      await almacenConstruccionOffline.actualizarCronogramaTarea(tareaId, actualizacion)
      setTareas((prev) =>
        prev.map((t) => (t.id === tareaId ? { ...t, ...actualizacion } : t)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar la tarea')
    }
  }

  const handleEliminarTarea = async (tareaId: string) => {
    if (!confirm('¿Eliminar esta tarea del cronograma?')) return
    try {
      // localStorage only; no delete op in store yet, so filter locally and mark via enqueue
      await almacenConstruccionOffline.actualizarCronogramaTarea(tareaId, {
        estado: 'ATRASADA',
      } as Partial<CronogramaTarea>)
      setTareas((prev) => prev.filter((t) => t.id !== tareaId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la tarea')
    }
  }

  // =========================================================================
  // Render
  // =========================================================================

  const user = getInternalSession()
  const puedeEditar = puedeEditarCronograma(user)

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cronograma de obra</h1>
          <p className="text-slate-500 text-sm">
            Seguimiento de tareas, hitos y comparación de fechas programadas vs ejecutadas.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Link to="/projects" className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">
            Volver a proyectos
          </Link>
        </div>
      </div>

      {proyecto && (
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-4 mb-2">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="font-semibold text-slate-900">{proyecto.codigo_proyecto}</span>
            <span className="text-slate-500">·</span>
            <span className="font-bold text-teal-900">{proyecto.nombre_proyecto}</span>
            <span className="text-slate-500">·</span>
            <span>{proyecto.municipio}, {proyecto.departamento_id}</span>
          </div>
        </div>
      )}

      {/* Métricas de resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Tareas totales</div>
          <div className="text-2xl font-bold text-slate-900">{resumenCronograma.total}</div>
        </div>
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Completadas</div>
          <div className="text-2xl font-bold text-emerald-700">{resumenCronograma.completadas}</div>
        </div>
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Atrasadas</div>
          <div className="text-2xl font-bold text-rose-700">{resumenCronograma.atrasadas}</div>
        </div>
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">En proceso</div>
          <div className="text-2xl font-bold text-amber-700">{resumenCronograma.enProceso}</div>
        </div>
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Programadas</div>
          <div className="text-2xl font-bold text-blue-700">{resumenCronograma.programadas}</div>
        </div>
        <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Avance promedio</div>
          <div className="text-2xl font-bold text-slate-900">{formatNumber(resumenCronograma.avancePromedio, 1)}%</div>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">Estado:</span>
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as EstadoTareaCronograma | 'TODOS')}
            className="rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2 py-1 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
          >
            <option value="TODOS">Todos</option>
            {ESTADO_TAREA_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <span className="text-[11px] font-semibold text-slate-500">Renglón:</span>
          <select
            value={filtroRenglon}
            onChange={(e) => setFiltroRenglon(e.target.value)}
            className="rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2 py-1 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
          >
            <option value="">Todos los renglones</option>
            {renglones.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre} ({r.fase_constructiva})
              </option>
            ))}
          </select>
        </div>
        {cargando && <span className="text-[10px] text-teal-600 animate-pulse">Cargando…</span>}
        {error && <span className="text-[10px] text-rose-600">{error}</span>}
      </div>

      {/* Formulario nueva tarea */}
      <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg p-4">
        <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
          📝 Nueva tarea de cronograma
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="col-span-full sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Tarea o hito
            </label>
            <input
              type="text"
              value={tareaForm.tarea}
              onChange={(e) => handleInputChange('tarea', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
              placeholder="Ej. Cimiento, estructuración, acabados"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Descripción
            </label>
            <input
              type="text"
              value={tareaForm.descripcion}
              onChange={(e) => handleInputChange('descripcion', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
              placeholder="Detalles de la tarea"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Renglón
            </label>
            <select
              value={tareaForm.proyectoRenglonId}
              onChange={(e) => handleInputChange('proyectoRenglonId', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            >
              <option value="">Sin renglón asignado</option>
              {renglones.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre} · {r.fase_constructiva}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Inicio programado
            </label>
            <input
              type="date"
              value={tareaForm.fechaInicioProgramada}
              onChange={(e) => handleInputChange('fechaInicioProgramada', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Fin programado
            </label>
            <input
              type="date"
              value={tareaForm.fechaFinProgramada}
              onChange={(e) => handleInputChange('fechaFinProgramada', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Duración (días)
            </label>
            <input
              type="number"
              value={tareaForm.duracionDiasProgramada}
              onChange={(e) => handleInputChange('duracionDiasProgramada', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
              min="1"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Estado
            </label>
            <select
              value={tareaForm.estado}
              onChange={(e) => handleInputChange('estado', e.target.value as EstadoTareaCronograma)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            >
              {ESTADO_TAREA_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Avance (%)
            </label>
            <input
              type="number"
              value={tareaForm.porcentajeAvance}
              onChange={(e) => handleInputChange('porcentajeAvance', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
              min="0"
              max="100"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
              Responsable
            </label>
            <input
              type="text"
              value={tareaForm.responsable}
              onChange={(e) => handleInputChange('responsable', e.target.value)}
              className="block w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
              placeholder="Nombre del responsable"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleGuardarTarea}
              disabled={guardando || !proyectoIdFromUrl}
              className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                guardando
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-teal-700 text-white hover:bg-teal-800'
              }`}
            >
              {guardando ? 'Guardando…' : 'Agregar tarea'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabla de tareas */}
      <div className="bg-[var(--color-bg-elevated)] border border-slate-200 rounded-lg overflow-hidden">
        <DataTable
          data={tareasFiltradas as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            {
              key: 'tarea',
              header: 'Tarea / hito',
              minWidth: 200,
              render: (v, row) => {
                const t = row as unknown as CronogramaTarea
                const estadoOpt = ESTADO_TAREA_OPTIONS.find((e) => e.value === t.estado)
                const atrasada =
                  t.estado !== 'COMPLETADA' &&
                  new Date(t.fecha_fin_programada) < new Date()
                return (
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">{String(v)}</span>
                    {atrasada && (
                      <span className="text-[10px] text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                        ⚠ Fecha vencida
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${estadoOpt?.color ?? 'bg-slate-50 text-slate-700 border-slate-200'}`}
                    >
                      {estadoOpt?.label ?? t.estado}
                    </span>
                  </div>
                )
              },
            },
            {
              key: 'renglon',
              header: 'Renglón',
              width: 150,
              render: (v, row) => {
                const t = row as unknown as CronogramaTarea
                const r = renglones.find((r) => r.id === t.proyecto_renglon_id)
                return r ? `${r.nombre} · ${r.fase_constructiva}` : '—'
              },
            },
            {
              key: 'inicio_prog',
              header: 'Inicio prog.',
              width: 120,
              render: (v) => formatDate(v as string),
            },
            {
              key: 'fin_prog',
              header: 'Fin prog.',
              width: 120,
              render: (v) => formatDate(v as string),
            },
            {
              key: 'fin_real',
              header: 'Fin real',
              width: 120,
              render: (v) => (v as string) ? formatDate(v as string) : '—',
            },
            {
              key: 'avance',
              header: 'Avance',
              width: 100,
              align: 'center',
              render: (v, row) => {
                const t = row as unknown as CronogramaTarea
                return (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatNumber(t.porcentaje_avance, 0)}%
                    </span>
                    <div className="w-16 h-2 bg-slate-200 rounded overflow-hidden">
                      <div
                        className="h-full bg-teal-600"
                        style={{ width: `${Math.max(0, Math.min(100, t.porcentaje_avance))}%` }}
                      />
                    </div>
                  </div>
                )
              },
            },
            {
              key: 'responsable',
              header: 'Responsable',
              width: 140,
              render: (v) => (v as string) || '—',
            },
            {
              key: 'acciones',
              header: 'Estado',
              width: 140,
              align: 'center',
              render: (v, row) => {
                const t = row as unknown as CronogramaTarea
                return (
                  <div className="flex flex-col gap-1">
                    <select
                      value={t.estado}
                      onChange={(e) =>
                        handleActualizarEstado(
                          t.id,
                          e.target.value as EstadoTareaCronograma,
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2 py-1 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    >
                      {ESTADO_TAREA_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    {puedeEditar && (
                      <button
                        type="button"
                        onClick={() => handleEliminarTarea(t.id)}
                        className="text-[10px] text-rose-600 hover:text-rose-800 underline decoration-1"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                )
              },
            },
          ]}
          emptyMessage="No hay tareas de cronograma para este proyecto"
          emptyIcon="📅"
          maxHeight={500}
        />
      </div>

      {/* Nota sobre programado vs ejecutado */}
      <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
        <p className="font-semibold mb-1">Comparativa programado vs ejecutado</p>
        <p className="text-amber-700">
          Las tareas con fecha de fin programada pasada y sin marcar como completadas se
          consideran automáticamente en riesgo de retraso. Use el estado de cada tarea para
          registrar el avance real sobre el cronograma base del proyecto.
        </p>
      </div>
    </div>
  )
}
