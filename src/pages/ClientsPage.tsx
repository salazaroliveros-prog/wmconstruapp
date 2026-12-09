/**
 * ClientsPage - Registro de clientes.
 * Permite crear y listar clientes (persona individual o jurídica con NIT/DPI).
 * Persistencia en AlmacenConstruccionOffline (localStorage + Firestore).
 * Vinculación obligatoria cliente → proyecto.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { almacenConstruccionOffline } from '../persistence/construction-store'
import { formatCurrency, formatDate } from '../lib/format'
import type { Cliente, TipoPersona } from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// ClientsPage
// =========================================================================

export default function ClientsPage() {
  const navigate = useNavigate()

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [formData, setFormData] = useState<Partial<Cliente>>({})
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState(false)

  // =========================================================================
  // Carga
  // =========================================================================

  const cargarClientes = useCallback(async () => {
    setCargando(true)
    try {
      const lista = await almacenConstruccionOffline.obtenerClientes()
      setClientes(lista)
    } catch {
      setClientes([])
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargarClientes()
  }, [cargarClientes])

  const totalClientes = clientes.length
  const clientesIndividuales = clientes.filter((c) => c.tipo_persona === 'INDIVIDUAL').length
  const clientesJuridicos = clientes.filter((c) => c.tipo_persona === 'JURIDICA').length

  // =========================================================================
  // Validación
  // =========================================================================

  const validarFormulario = (data: Partial<Cliente>): Record<string, string> => {
    const e: Record<string, string> = {}
    if (!data.tipo_persona) e.tipo_persona = 'Selecciona el tipo de persona.'
    if (!data.nombre_razon_social?.trim()) e.nombre_razon_social = 'El nombre o razón social es obligatorio.'
    if (data.tipo_persona === 'JURIDICA' && !data.nit?.trim()) e.nit = 'El NIT es obligatorio para personas jurídicas.'
    if (data.tipo_persona === 'INDIVIDUAL' && !data.dpi_representante?.trim()) e.dpi_representante = 'El DPI del representante es obligatorio.'
    return e
  }

  const handleInputChange = (key: keyof Cliente, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  const handleSelectChange = (key: keyof Cliente, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => { const next = { ...prev }; delete next[key]; return next })
  }

  // =========================================================================
  // Guardado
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
      const cliente: Cliente = {
        id: `client-${Date.now()}`,
        tipo_persona: formData.tipo_persona!,
        nombre_razon_social: formData.nombre_razon_social!.trim(),
        nit: formData.nit?.trim() || undefined,
        dpi_representante: formData.dpi_representante?.trim() || undefined,
        telefono: formData.telefono?.trim() || undefined,
        correo: formData.correo?.trim() || undefined,
        direccion: formData.direccion?.trim() || undefined,
        created_at: now,
      }
      await almacenConstruccionOffline.guardarCliente(cliente)
      setClientes((prev) => [cliente, ...prev])
      setFormAbierto(false)
      setFormData({})
      setErrores({})
      setEnvio(false)
      navigate(`/clients/${cliente.id}`)
    } catch {
      setEnvio(false)
    }
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const TIPO_OPTIONS: { value: TipoPersona; label: string }[] = [
    { value: 'INDIVIDUAL', label: 'Persona Individual' },
    { value: 'JURIDICA', label: 'Persona Jurídica' },
  ]

  const getTipoColor = (tipo: TipoPersona) =>
    tipo === 'JURIDICA'
      ? 'text-blue-700 bg-blue-50 border-blue-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200'

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando clientes…</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo style={{ width: 32, height: 32 }} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Clientes</h1>
            <p className="text-xs text-slate-500">
              Registro de clientes (individual / jurídica) con NIT y DPI.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFormAbierto(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          + Nuevo cliente
        </button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric label="Total clientes" value={totalClientes.toString()} trendColor="neutral" icon="👥" />
        <CompactMetric label="Individuales" value={clientesIndividuales.toString()} trendColor="neutral" icon="👤" />
        <CompactMetric label="Jurídicos" value={clientesJuridicos.toString()} trendColor="neutral" icon="🏢" />
        <CompactMetric label="Moneda" value="GTQ" trendColor="neutral" icon="Q" />
      </div>

      {/* Tabla */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <DataTable
          data={clientes as unknown as Record<string, unknown>[]}
          keyField="id"
          onRowClick={(c) => navigate(`/clients/${c.id}`)}
          columns={[
            { key: 'nombre_razon_social', header: 'Nombre / Razón Social', minWidth: 200 },
            { key: 'tipo_persona', header: 'Tipo', width: 100, align: 'center', render: (v) => {
              const tipo = String(v ?? '') as TipoPersona
              const label = TIPO_OPTIONS.find((o) => o.value === tipo)?.label ?? tipo
              const color = getTipoColor(tipo)
              return (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                  {label}
                </span>
              )
            }},
            { key: 'nit', header: 'NIT', width: 110, render: (v) => String(v ?? '—') },
            { key: 'dpi_representante', header: 'DPI Representante', width: 120, render: (v) => String(v ?? '—') },
            { key: 'telefono', header: 'Teléfono', width: 120, render: (v) => String(v ?? '—') },
            { key: 'correo', header: 'Correo', minWidth: 150, render: (v) => String(v ?? '—') },
            { key: 'created_at', header: 'Creado', width: 110, align: 'center', render: (v) => formatDate(String(v ?? '')) },
          ]}
          emptyMessage="No hay clientes registrados aún."
          emptyIcon="👥"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      {/* Modal de creación de cliente */}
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
                  <h2 className="text-lg font-bold text-slate-900">Nuevo cliente</h2>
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
                      Tipo de persona
                    </label>
                    <select
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.tipo_persona ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.tipo_persona ?? ''}
                      onChange={(e) => handleSelectChange('tipo_persona', e.target.value as TipoPersona)}
                    >
                      <option value="">Seleccionar</option>
                      {TIPO_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    {errores.tipo_persona && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.tipo_persona}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Nombre o Razón Social
                    </label>
                    <input
                      type="text"
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                        errores.nombre_razon_social ? 'border-rose-500' : 'border-slate-300'
                      } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.nombre_razon_social ?? ''}
                      onChange={(e) => handleInputChange('nombre_razon_social', e.target.value)}
                      placeholder="Ej. Constructora XYZ S.A. / Juan Pérez"
                    />
                    {errores.nombre_razon_social && (
                      <p className="mt-1 text-[11px] text-rose-600">{errores.nombre_razon_social}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        NIT
                      </label>
                      <input
                        type="text"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.nit ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.nit ?? ''}
                        onChange={(e) => handleInputChange('nit', e.target.value)}
                        placeholder="Ej. 1234567-8"
                      />
                      {errores.nit && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.nit}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        DPI Representante
                      </label>
                      <input
                        type="text"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm ${
                          errores.dpi_representante ? 'border-rose-500' : 'border-slate-300'
                        } focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.dpi_representante ?? ''}
                        onChange={(e) => handleInputChange('dpi_representante', e.target.value)}
                        placeholder="Ej. 1234 56789 1011"
                      />
                      {errores.dpi_representante && (
                        <p className="mt-1 text-[11px] text-rose-600">{errores.dpi_representante}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Teléfono
                      </label>
                      <input
                        type="text"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.telefono ?? ''}
                        onChange={(e) => handleInputChange('telefono', e.target.value)}
                        placeholder="Ej. 5555-1234"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                        Correo
                      </label>
                      <input
                        type="email"
                        className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                        value={formData.correo ?? ''}
                        onChange={(e) => handleInputChange('correo', e.target.value)}
                        placeholder="ejemplo@empresa.com.gt"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                      Dirección
                    </label>
                    <textarea
                      className={`block w-full rounded-lg border px-3 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none`}
                      value={formData.direccion ?? ''}
                      onChange={(e) => handleInputChange('direccion', e.target.value)}
                      placeholder="Dirección completa del cliente"
                      rows={2}
                    />
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    disabled={envio}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={envio}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    {envio ? 'Guardando…' : 'Crear cliente'}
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
