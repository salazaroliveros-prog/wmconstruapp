/**
 * BitacoraPage - Bitácora de campo por renglón (FASE8).
 * Registra:
 *  - Fotos con descripción y evidencia por renglón
 *  - Clima diario (temperaturas, precipitación, condición)
 *  - Incidencias (seguridad, calidad, ambiental, logística)
 *  - Horas máquina por equipo
 *  - Registro de combustible
 *  - Mantenimiento de maquinaria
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
import { formatDate, formatNumber, formatCurrency, formatUnitPrice } from '../lib/format'
import { getInternalSession } from '../auth/internalAuth'
import { puedeEditarBitacora } from '../auth/rbac'
import type {
  BitacoraClima,
  BitacoraFoto,
  BitacoraIncidencia,
  CombustibleRegistro,
  MaquinaHoras,
  MantenimientoMaquinaria,
  Proyecto,
  TipoIncidencia,
} from '../domain/entities'
import DataTable from '../components/DataTable'

// =========================================================================
// Tipos internos de formulario
// =========================================================================

interface FotoForm {
  descripcion: string
  urlFoto: string
  fechaFoto: string
  tomadoPor: string
}

interface ClimaForm {
  fecha: string
  tempMax: number
  tempMin: number
  precipitacion: number
  condicion: string
  vientoKmh?: number
  observaciones: string
}

interface IncidenciaForm {
  tipo: TipoIncidencia
  descripcion: string
  fecha: string
  reportadoPor: string
  estado: 'ABIERTA' | 'EN_PROCESO' | 'RESUELDA' | 'CERRADA'
  prioridad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'
}

interface MaquinaForm {
  equipo: string
  fecha: string
  horasMaquina: number
  operador?: string
  combustibleGalones?: number
}

interface CombustibleForm {
  equipo?: string
  fecha: string
  tipoCombustible: string
  galones: number
  precioPorGalon: number
  kilometraje?: number
}

interface MantenimientoForm {
  equipo: string
  tipoMantenimiento: string
  fecha: string
  descripcion: string
  costo: number
  proximoMantenimiento?: string
  realizadoPor: string
}

// =========================================================================
// BitacoraPage
// =========================================================================

export default function BitacoraPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [fotos, setFotos] = useState<BitacoraFoto[]>([])
  const [climas, setClimas] = useState<BitacoraClima[]>([])
  const [incidencias, setIncidencias] = useState<BitacoraIncidencia[]>([])
  const [maquinas, setMaquinas] = useState<MaquinaHoras[]>([])
  const [combustibles, setCombustibles] = useState<CombustibleRegistro[]>([])
  const [mantenimientos, setMantenimientos] = useState<MantenimientoMaquinaria[]>([])

  const user = getInternalSession()
  const puedeEditar = puedeEditarBitacora(user)

  // Formularios (uno por pestaña)
  const [fotoForm, setFotoForm] = useState<FotoForm>({
    descripcion: '',
    urlFoto: '',
    fechaFoto: new Date().toISOString().slice(0, 10),
    tomadoPor: '',
  })
  const [climaForm, setClimaForm] = useState<ClimaForm>({
    fecha: new Date().toISOString().slice(0, 10),
    tempMax: 0,
    tempMin: 0,
    precipitacion: 0,
    condicion: 'soleado',
    vientoKmh: undefined,
    observaciones: '',
  })
  const [incidenciaForm, setIncidenciaForm] = useState<IncidenciaForm>({
    tipo: 'OTRO',
    descripcion: '',
    fecha: new Date().toISOString().slice(0, 10),
    reportadoPor: '',
    estado: 'ABIERTA',
    prioridad: 'MEDIA',
  })
  const [maquinaForm, setMaquinaForm] = useState<MaquinaForm>({
    equipo: '',
    fecha: new Date().toISOString().slice(0, 10),
    horasMaquina: 0,
    operador: undefined,
    combustibleGalones: undefined,
  })
  const [combustibleForm, setCombustibleForm] = useState<CombustibleForm>({
    equipo: undefined,
    fecha: new Date().toISOString().slice(0, 10),
    tipoCombustible: 'diesel',
    galones: 0,
    precioPorGalon: 0,
    kilometraje: undefined,
  })
  const [mantenimientoForm, setMantenimientoForm] = useState<MantenimientoForm>({
    equipo: '',
    tipoMantenimiento: 'preventivo',
    fecha: new Date().toISOString().slice(0, 10),
    descripcion: '',
    costo: 0,
    proximoMantenimiento: undefined,
    realizadoPor: '',
  })

  const [activeTab, setActiveTab] = useState<'fotos' | 'clima' | 'incidencias' | 'maquinas' | 'combustible' | 'mantenimiento'>('fotos')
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
        const [fs, cs, ins, ms, cbs, mans] = await Promise.all([
          almacenConstruccionOffline.obtenerBitacoraFotos(pid),
          almacenConstruccionOffline.obtenerBitacoraClima(pid),
          almacenConstruccionOffline.obtenerBitacoraIncidencias(pid),
          almacenConstruccionOffline.obtenerMaquinaHoras(pid),
          almacenConstruccionOffline.obtenerCombustibleRegistro(pid),
          almacenConstruccionOffline.obtenerMantenimientoMaquinaria(pid),
        ])
        setFotos(fs)
        setClimas(cs)
        setIncidencias(ins)
        setMaquinas(ms)
        setCombustibles(cbs)
        setMantenimientos(mans)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la bitácora')
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Handlers de guardado
  // =========================================================================

  const handleGuardarFoto = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const foto: BitacoraFoto = {
        id: `bf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        descripcion: fotoForm.descripcion.trim(),
        url_foto: fotoForm.urlFoto.trim(),
        fecha_foto: fotoForm.fechaFoto,
        tomado_por: fotoForm.tomadoPor.trim() || undefined,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarBitacoraFoto(foto)
      setFotos((prev) => [foto, ...prev])
      setFotoForm({
        descripcion: '',
        urlFoto: '',
        fechaFoto: new Date().toISOString().slice(0, 10),
        tomadoPor: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la foto')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarClima = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const clima: BitacoraClima = {
        id: `bc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        fecha: climaForm.fecha,
        temperatura_max: climaForm.tempMax,
        temperatura_min: climaForm.tempMin,
        precipitacion_mm: climaForm.precipitacion,
        condicion: climaForm.condicion,
        viento_kmh: climaForm.vientoKmh,
        observaciones: climaForm.observaciones.trim() || undefined,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarBitacoraClima(clima)
      setClimas((prev) => [clima, ...prev])
      setClimaForm({
        fecha: new Date().toISOString().slice(0, 10),
        tempMax: 0,
        tempMin: 0,
        precipitacion: 0,
        condicion: 'soleado',
        vientoKmh: undefined,
        observaciones: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el registro de clima')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarIncidencia = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const inc: BitacoraIncidencia = {
        id: `bi-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        tipo: incidenciaForm.tipo,
        descripcion: incidenciaForm.descripcion.trim(),
        fecha: incidenciaForm.fecha,
        reportado_por: incidenciaForm.reportadoPor.trim() || undefined,
        estado: incidenciaForm.estado,
        prioridad: incidenciaForm.prioridad,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarBitacoraIncidencia(inc)
      setIncidencias((prev) => [inc, ...prev])
      setIncidenciaForm({
        tipo: 'OTRO',
        descripcion: '',
        fecha: new Date().toISOString().slice(0, 10),
        reportadoPor: '',
        estado: 'ABIERTA',
        prioridad: 'MEDIA',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la incidencia')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarMaquina = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const m: MaquinaHoras = {
        id: `mh-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        equipo: maquinaForm.equipo.trim(),
        fecha: maquinaForm.fecha,
        horas_maquina: maquinaForm.horasMaquina,
        operador: maquinaForm.operador || undefined,
        combustible_galones: maquinaForm.combustibleGalones,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarMaquinaHoras(m)
      setMaquinas((prev) => [m, ...prev])
      setMaquinaForm({
        equipo: '',
        fecha: new Date().toISOString().slice(0, 10),
        horasMaquina: 0,
        operador: undefined,
        combustibleGalones: undefined,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar horas máquina')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarCombustible = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const cb: CombustibleRegistro = {
        id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        equipo: combustibleForm.equipo || undefined,
        fecha: combustibleForm.fecha,
        tipo_combustible: combustibleForm.tipoCombustible,
        galones: combustibleForm.galones,
        precio_por_galon: combustibleForm.precioPorGalon,
        costo_total: Math.round(combustibleForm.galones * combustibleForm.precioPorGalon * 100) / 100,
        kilometraje: combustibleForm.kilometraje,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarCombustibleRegistro(cb)
      setCombustibles((prev) => [cb, ...prev])
      setCombustibleForm({
        equipo: undefined,
        fecha: new Date().toISOString().slice(0, 10),
        tipoCombustible: 'diesel',
        galones: 0,
        precioPorGalon: 0,
        kilometraje: undefined,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el registro de combustible')
    } finally {
      setGuardando(false)
    }
  }

  const handleGuardarMantenimiento = async () => {
    if (!proyectoIdFromUrl) {
      setError('No se identificó el proyecto')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const man: MantenimientoMaquinaria = {
        id: `mm-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        proyecto_id: proyectoIdFromUrl,
        equipo: mantenimientoForm.equipo.trim(),
        tipo_mantenimiento: mantenimientoForm.tipoMantenimiento,
        fecha: mantenimientoForm.fecha,
        descripcion: mantenimientoForm.descripcion.trim(),
        costo: mantenimientoForm.costo,
        proximo_mantenimiento: mantenimientoForm.proximoMantenimiento || undefined,
        realizado_por: mantenimientoForm.realizadoPor.trim() || undefined,
        creado_en: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarMantenimientoMaquinaria(man)
      setMantenimientos((prev) => [man, ...prev])
      setMantenimientoForm({
        equipo: '',
        tipoMantenimiento: 'preventivo',
        fecha: new Date().toISOString().slice(0, 10),
        descripcion: '',
        costo: 0,
        proximoMantenimiento: undefined,
        realizadoPor: '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el mantenimiento')
    } finally {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Resúmenes KPI
  // =========================================================================

  const totalCombustible = useMemo(
    () =>
      combustibles.reduce((acc, c) => acc + c.costo_total, 0),
    [combustibles],
  )
  const totalHorasMaquina = useMemo(
    () => maquinas.reduce((acc, m) => acc + m.horas_maquina, 0),
    [maquinas],
  )
  const incidenciasAbiertas = useMemo(
    () => incidencias.filter((i) => i.estado === 'ABIERTA').length,
    [incidencias],
  )
  const incidenciasCriticas = useMemo(
    () => incidencias.filter((i) => i.prioridad === 'CRITICA').length,
    [incidencias],
  )

  // =========================================================================
  // Render
  // =========================================================================

  const TIPO_INCIDENCIA_LABELS: Record<TipoIncidencia, string> = {
    SEGURIDAD: 'Seguridad',
    CALIDAD: 'Calidad',
    AMBIENTAL: 'Ambiental',
    LOGISTICA: 'Logística',
    OTRO: 'Otro',
  }

  const ESTADO_INCIDENCIA_LABELS: Record<string, string> = {
    ABIERTA: 'Abierta',
    EN_PROCESO: 'En proceso',
    RESUELDA: 'Resuelta',
    CERRADA: 'Cerrada',
  }

  const PRIORIDAD_LABELS: Record<string, string> = {
    BAJA: 'Baja',
    MEDIA: 'Media',
    ALTA: 'Alta',
    CRITICA: 'Crítica',
  }

  const tabs: { id: string; label: string; icono: string }[] = [
    { id: 'fotos', label: 'Fotos', icono: '📸' },
    { id: 'clima', label: 'Clima', icono: '🌤️' },
    { id: 'incidencias', label: 'Incidencias', icono: '⚠️' },
    { id: 'maquinas', label: 'Horas máquina', icono: '🚜' },
    { id: 'combustible', label: 'Combustible', icono: '⛽' },
    { id: 'mantenimiento', label: 'Mantenimiento', icono: '🔧' },
  ]

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bitácora de campo</h1>
          <p className="text-slate-500 text-sm">
            Registro de fotos, clima, incidencias, máquina, combustible y mantenimiento por obra.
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
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Fotos registradas</div>
          <div className="text-2xl font-bold text-slate-900">{fotos.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Registros de clima</div>
          <div className="text-2xl font-bold text-slate-900">{climas.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Incidencias abiertas</div>
          <div className={`text-2xl font-bold ${incidenciasAbiertas > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {incidenciasAbiertas}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Horas máquina</div>
          <div className="text-2xl font-bold text-slate-900">{formatNumber(totalHorasMaquina, 1)} h</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Costo combustible</div>
          <div className="text-2xl font-bold text-slate-900">{formatCurrency(totalCombustible)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Mantenimientos</div>
          <div className="text-2xl font-bold text-slate-900">{mantenimientos.length}</div>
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

      {/* Contenido de pestañas */}
      <div className="space-y-4">
        {/* FOTOS */}
        {activeTab === 'fotos' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                📸 Nueva foto de obra
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="col-span-full sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    value={fotoForm.descripcion}
                    onChange={(e) => setFotoForm({ ...fotoForm, descripcion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Ej. Avance de cimiento en renglón 01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    URL de la foto
                  </label>
                  <input
                    type="text"
                    value={fotoForm.urlFoto}
                    onChange={(e) => setFotoForm({ ...fotoForm, urlFoto: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fotoForm.fechaFoto}
                    onChange={(e) => setFotoForm({ ...fotoForm, fechaFoto: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tomado por
                  </label>
                  <input
                    type="text"
                    value={fotoForm.tomadoPor}
                    onChange={(e) => setFotoForm({ ...fotoForm, tomadoPor: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Responsable"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarFoto}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar foto'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={fotos as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'descripcion',
                    header: 'Descripción',
                    minWidth: 200,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'fecha_foto',
                    header: 'Fecha',
                    width: 120,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'tomado_por',
                    header: 'Tomado por',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'url_foto',
                    header: 'Foto',
                    width: 100,
                    render: (v) => {
                      const url = v as string
                      return url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-teal-600 hover:underline"
                        >
                          Ver foto
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )
                    },
                  },
                ]}
                emptyMessage="No hay fotos registradas"
                emptyIcon="📸"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* CLIMA */}
        {activeTab === 'clima' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                🌤️ Registro de clima diario
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={climaForm.fecha}
                    onChange={(e) => setClimaForm({ ...climaForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Temp. máx. (°C)
                  </label>
                  <input
                    type="number"
                    value={climaForm.tempMax}
                    onChange={(e) => setClimaForm({ ...climaForm, tempMax: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Temp. mín. (°C)
                  </label>
                  <input
                    type="number"
                    value={climaForm.tempMin}
                    onChange={(e) => setClimaForm({ ...climaForm, tempMin: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Precipitación (mm)
                  </label>
                  <input
                    type="number"
                    value={climaForm.precipitacion}
                    onChange={(e) => setClimaForm({ ...climaForm, precipitacion: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Condición
                  </label>
                  <select
                    value={climaForm.condicion}
                    onChange={(e) => setClimaForm({ ...climaForm, condicion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="soleado">Soleado</option>
                    <option value="nublado">Nublado</option>
                    <option value="lluvioso">Lluvioso</option>
                    <option value="parcialmente_nublado">Parcialmente nublado</option>
                    <option value="tormenta">Tormenta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Viento (km/h)
                  </label>
                  <input
                    type="number"
                    value={climaForm.vientoKmh ?? 0}
                    onChange={(e) => setClimaForm({ ...climaForm, vientoKmh: Number(e.target.value) || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.1"
                  />
                </div>
                <div className="col-span-full sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Observaciones
                  </label>
                  <input
                    type="text"
                    value={climaForm.observaciones}
                    onChange={(e) => setClimaForm({ ...climaForm, observaciones: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Observaciones del día"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarClima}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar clima'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={climas as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 120,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'temperatura_max',
                    header: 'Temp. máx.',
                    width: 100,
                    align: 'right',
                    render: (v) => `${formatNumber(v as number, 1)} °C`,
                  },
                  {
                    key: 'temperatura_min',
                    header: 'Temp. mín.',
                    width: 100,
                    align: 'right',
                    render: (v) => `${formatNumber(v as number, 1)} °C`,
                  },
                  {
                    key: 'precipitacion_mm',
                    header: 'Precip. (mm)',
                    width: 100,
                    align: 'right',
                    render: (v) => `${formatNumber(v as number, 1)} mm`,
                  },
                  {
                    key: 'condicion',
                    header: 'Condición',
                    width: 110,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'viento_kmh',
                    header: 'Viento',
                    width: 90,
                    align: 'right',
                    render: (v) => (v as number) ? `${formatNumber(v as number, 1)} km/h` : '—',
                  },
                ]}
                emptyMessage="No hay registros de clima"
                emptyIcon="🌤️"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* INCIDENCIAS */}
        {activeTab === 'incidencias' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                ⚠️ Nueva incidencia
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tipo
                  </label>
                  <select
                    value={incidenciaForm.tipo}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, tipo: e.target.value as TipoIncidencia })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    {Object.entries(TIPO_INCIDENCIA_LABELS).map(([key, label]) => (
                      <option key={key} value={key as TipoIncidencia}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-full sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    value={incidenciaForm.descripcion}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, descripcion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Describa la incidencia observada"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={incidenciaForm.fecha}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={incidenciaForm.estado}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, estado: e.target.value as 'ABIERTA' | 'EN_PROCESO' | 'RESUELDA' | 'CERRADA' })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="ABIERTA">Abierta</option>
                    <option value="EN_PROCESO">En proceso</option>
                    <option value="RESUELDA">Resuelta</option>
                    <option value="CERRADA">Cerrada</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Prioridad
                  </label>
                  <select
                    value={incidenciaForm.prioridad}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, prioridad: e.target.value as 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA' })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="BAJA">Baja</option>
                    <option value="MEDIA">Media</option>
                    <option value="ALTA">Alta</option>
                    <option value="CRITICA">Crítica</option>
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Reportado por
                  </label>
                  <input
                    type="text"
                    value={incidenciaForm.reportadoPor}
                    onChange={(e) => setIncidenciaForm({ ...incidenciaForm, reportadoPor: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Nombre"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarIncidencia}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar incidencia'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={incidencias as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'tipo',
                    header: 'Tipo',
                    width: 100,
                    render: (v) => TIPO_INCIDENCIA_LABELS[v as TipoIncidencia] ?? String(v),
                  },
                  {
                    key: 'descripcion',
                    header: 'Descripción',
                    minWidth: 200,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'estado',
                    header: 'Estado',
                    width: 100,
                    render: (v) => {
                      const ev = v as string
                      const color =
                        ev === 'RESUELDA' || ev === 'CERRADA'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : ev === 'EN_PROCESO'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-rose-700 bg-rose-50 border-rose-200'
                      return (
                        <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                          {ESTADO_INCIDENCIA_LABELS[ev] ?? ev}
                        </span>
                      )
                    },
                  },
                  {
                    key: 'prioridad',
                    header: 'Prioridad',
                    width: 90,
                    render: (v) => {
                      const pv = v as string
                      const color =
                        pv === 'CRITICA'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : pv === 'ALTA'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : pv === 'MEDIA'
                          ? 'text-amber-600 bg-amber-100 border-amber-200'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      return (
                        <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${color}`}>
                          {PRIORIDAD_LABELS[pv] ?? pv}
                        </span>
                      )
                    },
                  },
                  {
                    key: 'reportado_por',
                    header: 'Reportado por',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                ]}
                emptyMessage="No hay incidencias registradas"
                emptyIcon="⚠️"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* HORAS MÁQUINA */}
        {activeTab === 'maquinas' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                🚜 Horas máquina
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="col-span-full sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Equipo
                  </label>
                  <input
                    type="text"
                    value={maquinaForm.equipo}
                    onChange={(e) => setMaquinaForm({ ...maquinaForm, equipo: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Ej. Excavadora CAT 320"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={maquinaForm.fecha}
                    onChange={(e) => setMaquinaForm({ ...maquinaForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Horas máquina
                  </label>
                  <input
                    type="number"
                    value={maquinaForm.horasMaquina}
                    onChange={(e) => setMaquinaForm({ ...maquinaForm, horasMaquina: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.5"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Operador
                  </label>
                  <input
                    type="text"
                    value={maquinaForm.operador ?? ''}
                    onChange={(e) => setMaquinaForm({ ...maquinaForm, operador: e.target.value || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Nombre del operador"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Combustible (galones)
                  </label>
                  <input
                    type="number"
                    value={maquinaForm.combustibleGalones ?? 0}
                    onChange={(e) => setMaquinaForm({ ...maquinaForm, combustibleGalones: Number(e.target.value) || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.5"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarMaquina}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar horas'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={maquinas as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'equipo',
                    header: 'Equipo',
                    minWidth: 160,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'horas_maquina',
                    header: 'Horas',
                    width: 90,
                    align: 'right',
                    render: (v) => formatNumber(v as number, 1),
                  },
                  {
                    key: 'operador',
                    header: 'Operador',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'combustible_galones',
                    header: 'Combustible (gal)',
                    width: 110,
                    align: 'right',
                    render: (v) => (v as number) ? formatNumber(v as number, 1) : '—',
                  },
                ]}
                emptyMessage="No hay registros de horas máquina"
                emptyIcon="🚜"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* COMBUSTIBLE */}
        {activeTab === 'combustible' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                ⛽ Registro de combustible
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="col-span-full sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Equipo
                  </label>
                  <input
                    type="text"
                    value={combustibleForm.equipo ?? ''}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, equipo: e.target.value || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Ej. Camión volquete"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={combustibleForm.fecha}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tipo combustible
                  </label>
                  <input
                    type="text"
                    value={combustibleForm.tipoCombustible}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, tipoCombustible: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="diesel"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Galones
                  </label>
                  <input
                    type="number"
                    value={combustibleForm.galones}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, galones: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Precio por galón (Q)
                  </label>
                  <input
                    type="number"
                    value={combustibleForm.precioPorGalon}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, precioPorGalon: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.0001"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Kilometraje
                  </label>
                  <input
                    type="number"
                    value={combustibleForm.kilometraje ?? 0}
                    onChange={(e) => setCombustibleForm({ ...combustibleForm, kilometraje: Number(e.target.value) || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarCombustible}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar combustible'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={combustibles as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'equipo',
                    header: 'Equipo',
                    minWidth: 140,
                    render: (v) => (v as string) || '—',
                  },
                  {
                    key: 'tipo_combustible',
                    header: 'Tipo',
                    width: 90,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'galones',
                    header: 'Galones',
                    width: 90,
                    align: 'right',
                    render: (v) => formatNumber(v as number, 2),
                  },
                  {
                    key: 'precio_por_galon',
                    header: 'Precio/gal (Q)',
                    width: 100,
                    align: 'right',
                    render: (v) => formatUnitPrice(v as number),
                  },
                  {
                    key: 'costo_total',
                    header: 'Costo total (Q)',
                    width: 110,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                ]}
                emptyMessage="No hay registros de combustible"
                emptyIcon="⛽"
                maxHeight={400}
              />
            </div>
          </>
        )}

        {/* MANTENIMIENTO */}
        {activeTab === 'mantenimiento' && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1">
                🔧 Mantenimiento de maquinaria
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="col-span-full sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Equipo
                  </label>
                  <input
                    type="text"
                    value={mantenimientoForm.equipo}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, equipo: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Ej. Excavadora CAT 320"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Tipo
                  </label>
                  <select
                    value={mantenimientoForm.tipoMantenimiento}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, tipoMantenimiento: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  >
                    <option value="preventivo">Preventivo</option>
                    <option value="correctivo">Correctivo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={mantenimientoForm.fecha}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, fecha: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Descripción
                  </label>
                  <input
                    type="text"
                    value={mantenimientoForm.descripcion}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, descripcion: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Detalles del mantenimiento"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Costo (Q)
                  </label>
                  <input
                    type="number"
                    value={mantenimientoForm.costo}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, costo: Number(e.target.value) || 0 })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Próximo mantenimiento
                  </label>
                  <input
                    type="date"
                    value={mantenimientoForm.proximoMantenimiento ?? ''}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, proximoMantenimiento: e.target.value || undefined })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Realizado por
                  </label>
                  <input
                    type="text"
                    value={mantenimientoForm.realizadoPor}
                    onChange={(e) => setMantenimientoForm({ ...mantenimientoForm, realizadoPor: e.target.value })}
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="Responsable"
                  />
                </div>
                <div className="flex items-end lg:col-span-2">
                  <button
                    type="button"
                    onClick={handleGuardarMantenimiento}
                    disabled={guardando || !proyectoIdFromUrl || !puedeEditar}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 ${
                      guardando
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : !puedeEditar
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    {guardando ? 'Guardando…' : 'Registrar mantenimiento'}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <DataTable
                data={mantenimientos as unknown as Record<string, unknown>[]}
                keyField="id"
                columns={[
                  {
                    key: 'equipo',
                    header: 'Equipo',
                    minWidth: 160,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'tipo_mantenimiento',
                    header: 'Tipo',
                    width: 90,
                    render: (v) => (v as string) === 'preventivo' ? 'Preventivo' : 'Correctivo',
                  },
                  {
                    key: 'fecha',
                    header: 'Fecha',
                    width: 110,
                    render: (v) => formatDate(v as string),
                  },
                  {
                    key: 'descripcion',
                    header: 'Descripción',
                    minWidth: 180,
                    render: (v) => String(v ?? '—'),
                  },
                  {
                    key: 'costo',
                    header: 'Costo (Q)',
                    width: 100,
                    align: 'right',
                    render: (v) => formatCurrency(v as number),
                  },
                  {
                    key: 'realizado_por',
                    header: 'Realizado por',
                    width: 120,
                    render: (v) => (v as string) || '—',
                  },
                ]}
                emptyMessage="No hay mantenimientos registrados"
                emptyIcon="🔧"
                maxHeight={400}
              />
            </div>
          </>
        )}
      </div>

      {cargando && <p className="text-[10px] text-teal-600 animate-pulse">Cargando bitácora…</p>}
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  )
}
