/**
 * ReportsPage - Generador de reportes de obra Guatemala (GTQ).
 * Permite seleccionar un proyecto, las hojas de reporte a incluir y el
 * formato de exportación (Excel .xlsx con múltiples hojas o PDF de impresión).
 * Las hojas coinciden con las plantillas:
 * plantillas_reportes_construccion_gtq-v2/v3/v4.xlsx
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
  downloadXlsx,
  downloadCsv,
  printDocument,
  type CsvValue,
} from '../lib/export'
import {
  construirTodasLasHojas,
  hojasReporte,
  nombreHoja,
  type HojaReporte,
  type ReporteHoja,
  type ReporteOpciones,
} from '../domain/reportTemplates'
import {
  formatCurrency,
  formatDate,
  currentPeriodLabel,
  formatRelative,
} from '../lib/format'
import type { Proyecto } from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// ReportsPage
// =========================================================================

export default function ReportsPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [hojas, setHojas] = useState<HojaReporte[]>([])
  const [cargandoDatos, setCargandoDatos] = useState(true)
  const [exportando, setExportando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formato, setFormato] = useState<'xlsx' | 'pdf' | 'csv'>('xlsx')
  const [hojasSeleccionadas, setHojasSeleccionadas] = useState<Set<string>>(
    new Set(hojasReporte),
  )

  // =========================================================================
  // Carga de proyectos
  // =========================================================================

  const cargarProyectos = useCallback(async () => {
    try {
      const ps = await almacenConstruccionOffline.obtenerProyectos()
      setProyectos(ps)
      if (!proyectoIdFromUrl && ps.length > 0) {
        setProyecto(ps[0])
      }
    } catch {
      // Ignorar
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarProyectos()
  }, [cargarProyectos])

  // =========================================================================
  // Carga del reporte
  // =========================================================================

  const cargarReporte = useCallback(async () => {
    if (!proyectoIdFromUrl) {
      setCargandoDatos(false)
      return
    }
    setCargandoDatos(true)
    setError(null)
    try {
      const opciones: ReporteOpciones = {
        proyectoId: proyectoIdFromUrl,
        hojasSeleccionadas: Array.from(hojasSeleccionadas) as ReporteHoja[],
      }
      const resultado = await construirTodasLasHojas(opciones)
      setHojas(resultado)
      const p = await almacenConstruccionOffline.obtenerProyectoPorId(proyectoIdFromUrl)
      setProyecto(p ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error cargando reporte')
    } finally {
      setCargandoDatos(false)
    }
  }, [proyectoIdFromUrl, hojasSeleccionadas])

  useEffect(() => {
    cargarReporte()
  }, [cargarReporte])

  // =========================================================================
  // Cambio de proyecto desde el selector
  // =========================================================================

  const cambiarProyecto = (id: string) => {
    setProyecto(proyectos.find((p) => p.id === id) ?? null)
    navigate(`/projects/${id}/reports`)
  }

  // =========================================================================
  // Exportación
  // =========================================================================

  const handleExportar = async () => {
    if (!proyecto || hojas.length === 0) return
    setExportando(true)
    setError(null)
    try {
      const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const baseName = `wmconstruapp_reporte_${proyecto.codigo_proyecto}_${timestamp}`

      if (formato === 'xlsx') {
        const hojasExport = hojas.map((h) => ({
          nombre: nombreHoja[h.id as keyof typeof nombreHoja],
          filas: h.filas,
          anchosColumnas: h.anchosColumnas,
          titulo: h.titulo,
          subtitulo: h.subtitulo,
          resumen: h.resumen,
          firmas: h.firmas,
        }))
        downloadXlsx(baseName, hojasExport)
      } else if (formato === 'csv') {
        const primera = hojas[0]
        if (primera) {
          const headers: string[] = primera.filas[0]?.map((c) => String(c.c)) ?? []
          const rows: CsvValue[][] = primera.filas.slice(1).map((f) =>
            f.map((c) => c.c ?? '')
          )
          downloadCsv(baseName, headers, rows)
        }
      } else {
        const primera = hojas[0]
        if (primera) {
          printDocument({
            title: primera.titulo ?? 'Reporte',
            subtitle: primera.subtitulo,
            summary: primera.resumen,
            table: {
              headers: primera.filas[0]?.map((c) => String(c.c)) ?? [],
              rows: primera.filas.slice(1).map((f) => f.map((c) => c.c ?? '')),
            },
            totals: [],
          })
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error exportando reporte')
    } finally {
      setExportando(false)
    }
  }

  const toggleHoja = (id: string) => {
    setHojasSeleccionadas((prev) => {
      const siguiente = new Set(prev)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
  }

  const todasSeleccionadas = hojasReporte.every((h) => hojasSeleccionadas.has(h))

  if (cargandoDatos) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando reporte…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-slate-500">
        <p className="text-sm font-medium">{error}</p>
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

  if (!proyecto) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-slate-500">
        <p className="text-sm font-medium">No hay proyectos disponibles.</p>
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

  // Métricas del proyecto (obtenidas desde la hoja de presupuesto si existe)
  const hojaPresupuesto = hojas.find((h) => h.id === 'presupuesto_renglones')
  const costoDirectoResumen = hojaPresupuesto?.resumen?.find((r) => r.label === 'Costo Directo')
  const costoDirecto = costoDirectoResumen
    ? Number(costoDirectoResumen.value.replace(/[Q,\s]/g, ''))
    : 0
  const montoIndirectos = costoDirecto * (proyecto.porcentaje_indirectos / 100)
  const montoUtilidad = costoDirecto * (proyecto.porcentaje_utilidad / 100)
  const montoImprevistos = costoDirecto * (proyecto.porcentaje_imprevistos / 100)
  const baseImponible =
    costoDirecto + montoIndirectos + montoUtilidad + montoImprevistos
  const montoImpuestos = baseImponible * (proyecto.porcentaje_impuestos / 100)
  const precioVentaTotal = baseImponible + montoImpuestos

  // Construir columnas y datos para DataTable por cada hoja
  const tablasPorHoja = useMemo(
    () =>
      hojas.map((hoja) => {
        const cabeceras = hoja.filas[0]?.map((c, idx) => ({
          key: `col_${idx}`,
          header: String(c.c),
          width: hoja.anchosColumnas?.[idx],
          align: 'left' as const,
        })) ?? []
        const filas = hoja.filas.slice(1).filter((f) => f.length > 0)
        const datos: Record<string, unknown>[] = filas.map((f, rowIdx) => {
          const registro: Record<string, unknown> = { __row__: String(rowIdx) }
          f.forEach((c, colIdx) => {
            registro[`col_${colIdx}`] = c.c ?? ''
          })
          return registro
        })
        return { hoja, columnas: cabeceras, datos }
      }),
    [hojas],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo style={{ width: 32, height: 32 }} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">Reportes de Obra</h1>
            <p className="text-xs text-slate-500">
              Exportación a Excel y PDF · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
            value={proyecto.id}
            onChange={(e) => cambiarProyecto(e.target.value)}
          >
            {proyectos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo_proyecto} — {p.nombre_proyecto}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportar}
            disabled={exportando || hojas.length === 0}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              exportando || hojas.length === 0
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : formato === 'xlsx'
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'bg-slate-700 text-white hover:bg-slate-800'
            }`}
          >
            {exportando ? 'Exportando…' : `Exportar a ${formato.toUpperCase()}`}
          </button>
        </div>
      </div>

      {/* Métricas del proyecto */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric
          label="Costo Directo"
          value={formatCurrency(costoDirecto)}
          trendColor="neutral"
          icon="💰"
        />
        <CompactMetric
          label="Presupuesto General"
          value={formatCurrency(precioVentaTotal)}
          trendColor="neutral"
          icon="📋"
        />
        <CompactMetric
          label="IVA (12%)"
          value={formatCurrency(montoImpuestos)}
          trendColor="neutral"
          icon="🧾"
        />
        <CompactMetric
          label="Hojas"
          value={hojas.length.toString()}
          trendColor="neutral"
          icon="📄"
        />
      </div>

      {/* Selector de hojas y formato */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Hojas del reporte</h2>
            <div className="space-y-2">
              {hojasReporte.map((hojaId) => {
                const seleccionada = hojasSeleccionadas.has(hojaId)
                const hojaData = hojas.find((h) => h.id === hojaId)
                return (
                  <label key={hojaId} className="flex items-center gap-2 cursor-pointer select-none py-1.5 rounded-lg hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={seleccionada}
                      onChange={() => toggleHoja(hojaId)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span className="text-sm text-slate-700">
                      {nombreHoja[hojaId]}{hojaData ? ` (${hojaData.filas.length} filas)` : ''}
                    </span>
                  </label>
                )
              })}
              <div className="pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer py-1.5 rounded-lg hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={todasSeleccionadas}
                    onChange={() =>
                      setHojasSeleccionadas(
                        todasSeleccionadas ? new Set<string>() : new Set(hojasReporte),
                      )
                    }
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-sm text-slate-700">Seleccionar todas</span>
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Formato de exportación</h2>
            <div className="space-y-2">
              {(['xlsx', 'pdf', 'csv'] as const).map((f) => (
                <label key={f} className="flex items-center gap-2 cursor-pointer py-1.5 rounded-lg hover:bg-slate-50">
                  <input
                    type="radio"
                    checked={formato === f}
                    onChange={() => setFormato(f)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-sm text-slate-700">
                    {f === 'xlsx'
                      ? 'Excel (.xlsx)'
                      : f === 'pdf'
                        ? 'PDF (imprimir)'
                        : 'CSV'}
                    {f === 'xlsx' ? ' · múltiples hojas' : ''}
                  </span>
                </label>
              ))}
              <p className="text-[11px] text-slate-500 mt-2">
                Excel genera un libro con una hoja por reporte. PDF imprime la primera hoja con membrete.
              </p>
            </div>
          </div>
        </div>

        {/* Vista previa de las hojas seleccionadas */}
        <div className="lg:col-span-2 space-y-4">
          {tablasPorHoja.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-sm text-slate-500">
                Selecciona al menos una hoja para generar el reporte.
              </p>
            </div>
          ) : (
            tablasPorHoja.map(({ hoja, columnas, datos }) => (
              <div
                key={hoja.id}
                className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm overflow-hidden"
              >
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-slate-900">
                    {nombreHoja[hoja.id]}
                  </h3>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 bg-[var(--color-bg-elevated)] px-2 py-0.5 rounded border border-slate-200">
                    GTQ
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <DataTable
                    key={hoja.id}
                    data={datos}
                    columns={columnas}
                    keyField="__row__"
                    emptyMessage="Sin datos en esta hoja."
                    emptyIcon="📄"
                    className="mt-0"
                    style={{
                      border: 'none',
                      borderRadius: 0,
                      boxShadow: 'none',
                      background: 'transparent',
                    }}
                  />
                </div>
                {hoja.resumen?.length && (
                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="grid grid-cols-3 gap-4 text-[11px]">
                      {hoja.resumen.map((item) => (
                        <div key={item.label}>
                          <span className="block text-slate-500 uppercase font-semibold">
                            {item.label}
                          </span>
                          <span className="block font-mono tabular-nums font-bold text-slate-900">
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {hoja.firmas && (
                  <div className="border-t border-slate-100 px-4 py-3">
                    <div className="flex justify-between text-[10px] text-slate-500 mt-2">
                      <span>ELABORÓ / RESIDENTE DE OBRA</span>
                      <span>REVISÓ / CONTROL PRESUPUESTAL</span>
                      <span>APROBÓ / GERENCIA GENERAL</span>
                    </div>
                    <div className="flex justify-between h-12 text-slate-400">
                      <span>&nbsp;</span>
                      <span>&nbsp;</span>
                      <span>&nbsp;</span>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
