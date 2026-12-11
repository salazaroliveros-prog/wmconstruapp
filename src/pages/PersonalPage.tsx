/**
 * PersonalPage - Gestión de personal (RRHH).
 * Registro de trabajadores con DPI/NIT, especialidad, salario diario base y estado.
 * Estados: ACTIVO, INACTIVO, LISTA_NEGRA.
 * Persistencia en AlmacenConstruccionOffline (localStorage + Firestore).
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { almacenConstruccionOffline } from '../persistence/construction-store'
import { formatCurrency } from '../lib/format'
import type { Personal } from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// PersonalPage
// =========================================================================

export default function PersonalPage() {
  const navigate = useNavigate()

  const [personal, setPersonal] = useState<Personal[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [formData, setFormData] = useState<Partial<Personal>>({})
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState(false)
  const [filtroEstado, setFiltroEstado] = useState<'ACTIVO' | 'INACTIVO' | 'LISTA_NEGRA' | ''>('')
  const [busqueda, setBusqueda] = useState('')

  // =========================================================================
  // Carga de personal
  // =========================================================================

  const cargarPersonal = useCallback(async () => {
    setCargando(true)
    try {
      const p = await almacenConstruccionOffline.obtenerPersonal()
      setPersonal(p)
    } catch {
      setPersonal([])
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargarPersonal()
  }, [cargarPersonal])

  // =========================================================================
  // Filtros y métricas
  // =========================================================================

  const personalFiltrado = useMemo(() => {
    return personal.filter((p) => {
      const coincideEstado =
        !filtroEstado || p.estado === filtroEstado
      const coincideBusqueda =
        !busqueda ||
        p.nombres.toLowerCase().includes(busqueda.toLowerCase()) ||
        p.apellidos.toLowerCase().includes(busqueda.toLowerCase()) ||
        p.dpi.includes(busqueda) ||
        (p.nit?.includes(busqueda) ?? false) ||
        p.especialidad_puesto.toLowerCase().includes(busqueda.toLowerCase())
      return coincideEstado && coincideBusqueda
    })
  }, [personal, filtroEstado, busqueda])

  const totalActivos = personal.filter((p) => p.estado === 'ACTIVO').length
  const totalInactivos = personal.filter((p) => p.estado === 'INACTIVO').length
  const salarioPromedio =
    personal.length > 0
      ? personal.reduce((acc, p) => acc + p.salario_diario_base, 0) / personal.length
      : 0

  // =========================================================================
  // Validación
  // =========================================================================

  const validarFormulario = (data: Partial<Personal>): Record<string, string> => {
    const e: Record<string, string> = {}
    if (!data.nombres?.trim()) e.nombres = 'Los nombres son obligatorios.'
    if (!data.apellidos?.trim()) e.apellidos = 'Los apellidos son obligatorios.'
    if (!data.dpi?.trim()) e.dpi = 'El DPI es obligatorio.'
    else if (!/^\d{13}$/.test(data.dpi.trim())) e.dpi = 'El DPI debe tener 13 dígitos.'
    if (!data.especialidad_puesto?.trim()) e.especialidad_puesto = 'La especialidad/puesto es obligatoria.'
    if (!data.salario_diario_base || Number(data.salario_diario_base) <= 0)
      e.salario_diario_base = 'El salario diario base debe ser mayor a 0.'
    if (!data.estado) e.estado = 'Selecciona un estado.'
    return e
  }

  const handleInputChange = (key: keyof Personal, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  const handleNumericChange = (key: keyof Personal, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  // =========================================================================
  // Guardado de personal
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
      const persona: Personal = {
        id: `per-${Date.now()}`,
        nombres: formData.nombres!.trim(),
        apellidos: formData.apellidos!.trim(),
        dpi: formData.dpi!.trim(),
        nit: formData.nit?.trim() || undefined,
        telefono: formData.telefono?.trim() || undefined,
        direccion: formData.direccion?.trim() || undefined,
        contacto_emergencia_nombre: undefined,
        contacto_emergencia_telefono: undefined,
        especialidad_puesto: formData.especialidad_puesto!.trim(),
        salario_diario_base: Number(formData.salario_diario_base),
        cuenta_bancaria: undefined,
        estado: formData.estado!,
        created_at: now,
        updated_at: now,
      }
      await almacenConstruccionOffline.guardarPersonal(persona)
      setPersonal((prev) => [persona, ...prev])
      setFormAbierto(false)
      setFormData({})
      setErrores({})
      setEnvio(false)
    } catch {
      setEnvio(false)
    }
  }

  // =========================================================================
  // Cambiar estado de personal
  // =========================================================================

  const cambiarEstado = async (persona: Personal, nuevoEstado: Personal['estado']) => {
    try {
      const actualizado: Personal = {
        ...persona,
        estado: nuevoEstado,
        updated_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarPersonal(actualizado)
      setPersonal((prev) => prev.map((p) => (p.id === persona.id ? actualizado : p)))
    } catch {
      // silencioso
    }
  }

  const ESTADO_BADGE: Record<string, string> = {
    ACTIVO: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    INACTIVO: 'text-amber-700 bg-amber-50 border-amber-200',
    LISTA_NEGRA: 'text-rose-700 bg-rose-50 border-rose-200',
  }

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando personal…</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo style={{ width: 32, height: 32 }} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Personal (RRHH)</h1>
            <p className="text-xs text-slate-500">
              Registro de trabajadores · DPI, salario diario base y estado
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFormAbierto(true)}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800"
        >
          + Trabajador
        </button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric label="Total" value={personal.length.toString()} trendColor="neutral" icon="👷" />
        <CompactMetric label="Activos" value={totalActivos.toString()} trendColor="success" icon="✅" />
        <CompactMetric label="Inactivos" value={totalInactivos.toString()} trendColor="neutral" icon="⏸️" />
        <CompactMetric label="Salario diario promedio" value={formatCurrency(salarioPromedio)} trendColor="neutral" icon="Q" />
      </div>

      {/* Filtros y búsqueda */}
      <div className="flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
            Buscar (nombre, DPI, puesto)
          </label>
          <input
            type="text"
            className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar trabajador…"
          />
        </div>
        <div className="min-w-[180px]">
          <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
            Estado
          </label>
          <select
            className="block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as any)}
          >
            <option value="">Todos</option>
            <option value="ACTIVO">Activo</option>
            <option value="INACTIVO">Inactivo</option>
            <option value="LISTA_NEGRA">Lista negra</option>
          </select>
        </div>
      </div>

      {/* Formulario de nuevo trabajador */}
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
                  <h2 className="text-lg font-bold text-slate-900">Nuevo trabajador</h2>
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
                      Nombres
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.nombres ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.nombres ?? ''}
                      onChange={(e) => handleInputChange('nombres', e.target.value)}
                      placeholder="Juan Carlos"
                    />
                    {errores.nombres && <p className="mt-1 text-[11px] text-rose-600">{errores.nombres}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Apellidos
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.apellidos ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.apellidos ?? ''}
                      onChange={(e) => handleInputChange('apellidos', e.target.value)}
                      placeholder="Pérez López"
                    />
                    {errores.apellidos && <p className="mt-1 text-[11px] text-rose-600">{errores.apellidos}</p>}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      DPI (13 dígitos)
                    </label>
                    <input
                      type="text"
                      maxLength={13}
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.dpi ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.dpi ?? ''}
                      onChange={(e) => handleInputChange('dpi', e.target.value.replace(/\D/g, '').slice(0, 13))}
                      placeholder="1234567890101"
                    />
                    {errores.dpi && <p className="mt-1 text-[11px] text-rose-600">{errores.dpi}</p>}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      NIT (opcional)
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.nit ?? ''}
                      onChange={(e) => handleInputChange('nit', e.target.value)}
                      placeholder="1234567-8"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Teléfono
                    </label>
                    <input
                      type="tel"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.telefono ?? ''}
                      onChange={(e) => handleInputChange('telefono', e.target.value)}
                      placeholder="5555-1234"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Especialidad / Puesto
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.especialidad_puesto ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.especialidad_puesto ?? ''}
                      onChange={(e) => handleInputChange('especialidad_puesto', e.target.value)}
                      placeholder="Albañil, Carpintero, Ayudante…"
                    />
                    {errores.especialidad_puesto && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.especialidad_puesto}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Salario diario base (Q)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.salario_diario_base ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.salario_diario_base ?? ''}
                      onChange={(e) => handleNumericChange('salario_diario_base', e.target.value)}
                      placeholder="150.00"
                    />
                    {errores.salario_diario_base && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.salario_diario_base}</p>
                    )}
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
                      onChange={(e) => handleInputChange('estado', e.target.value as Personal['estado'])}
                    >
                      <option value="ACTIVO">Activo</option>
                      <option value="INACTIVO">Inactivo</option>
                      <option value="LISTA_NEGRA">Lista negra</option>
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
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    {envio ? 'Guardando…' : 'Crear trabajador'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de personal */}
      <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2">
          <p className="text-xs font-semibold text-slate-700">
            {personalFiltrado.length} de {personal.length} trabajador(es)
          </p>
        </div>
        <DataTable
          data={personalFiltrado as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'dpi', header: 'DPI', width: 120 },
            { key: 'nombres', header: 'Nombres', minWidth: 140, render: (v, row) => `${row.nombres} ${row.apellidos}` },
            { key: 'apellidos', header: '', width: 0 },
            { key: 'especialidad_puesto', header: 'Puesto', minWidth: 150 },
            { key: 'salario_diario_base', header: 'Salario diario (Q)', width: 130, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
            { key: 'estado', header: 'Estado', width: 110, align: 'center', render: (v) => {
              const estado = String(v ?? 'ACTIVO')
              const color = ESTADO_BADGE[estado] || ESTADO_BADGE.ACTIVO
              return (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                  {estado}
                </span>
              )
            }},
            { key: 'telefono', header: 'Teléfono', width: 120, render: (v) => String(v ?? '—') },
          ]}
          emptyMessage="No hay trabajadores registrados aún."
          emptyIcon="👷"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      {/* Acciones rápidas por estado */}
      {personal.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Cambiar estado de trabajador</h2>
          <p className="text-xs text-slate-500 mb-3">
            Selecciona un trabajador y su nuevo estado.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {personalFiltrado.map((p) => (
              <div key={p.id} className="border border-slate-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {p.nombres} {p.apellidos}
                </p>
                <p className="text-[10px] text-slate-500 mb-2">{p.dpi}</p>
                <p className="text-[10px] text-slate-600 mb-3">{p.especialidad_puesto}</p>
                <div className="flex gap-2">
                  {(['ACTIVO', 'INACTIVO', 'LISTA_NEGRA'] as const).map((estado) => (
                    <button
                      key={estado}
                      type="button"
                      onClick={() => cambiarEstado(p, estado)}
                      disabled={p.estado === estado}
                      className={`flex-1 rounded border px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                        p.estado === estado
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : estado === 'ACTIVO'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : estado === 'INACTIVO'
                              ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {estado}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-400 text-right mt-2">
        GTQ · DPI 13 dígitos · Estados: Activo / Inactivo / Lista negra
      </div>
    </div>
  )
}
