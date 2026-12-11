/**
 * WarehousePage - Movimientos de bodega.
 * Implementa el control de inventario de materiales en obra:
 * - Registro de movimientos de bodega por tipo:
 *   ENTRADA_COMPRA (compra recibida), SALIDA_A_OBRA (despacho a renglón),
 *   DEVOLUCION_BODEGA (devolución de obra), AJUSTE_INVENTARIO (ajuste de stock)
 * - Consulta de stock actual por renglón (comprado vs despachado vs saldo)
 * - Tabla de movimientos con filtro por tipo y renglón
 * - Persistencia en AlmacenConstruccionOffline (localStorage + Firestore)
 * - Formatos GTQ y números con 4 decimales para cantidades unitarias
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
  formatCurrency,
  formatDate,
  formatNumber,
  currentPeriodLabel,
  formatRelative,
} from '../lib/format'
import type {
  MovimientoBodega,
  TipoMovimientoBodega,
  Proyecto,
  ProyectoRenglon,
  ProyectoRenglonMaterial,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// Tipos internos
// =========================================================================

const TIPO_MOVIMIENTO_OPTIONS: { value: TipoMovimientoBodega; label: string }[] = [
  { value: 'ENTRADA_COMPRA', label: 'Entrada por compra' },
  { value: 'SALIDA_A_OBRA', label: 'Salida a obra' },
  { value: 'DEVOLUCION_BODEGA', label: 'Devolución a bodega' },
  { value: 'AJUSTE_INVENTARIO', label: 'Ajuste de inventario' },
]

interface MovimientoForm {
  tipoMovimiento: TipoMovimientoBodega
  proyectoRenglonId: string
  insumoId?: string
  cantidad: number
  fechaMovimiento: string
  recibidoPor: string
}

interface StockRenglon {
  proyectoRenglonId: string
  renglonNombre: string
  unidadMedida: string
  comprado: number
  despachado: number
  devuelto: number
  saldo: number
}

// =========================================================================
// WarehousePage
// =========================================================================

export default function WarehousePage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [renglones, setRenglones] = useState<ProyectoRenglon[]>([])
  const [materialesMap, setMaterialesMap] = useState<Map<string, ProyectoRenglonMaterial[]>>(new Map())
  const [insumos, setInsumos] = useState<Array<{ id: string; codigo: string; nombre: string; unidad_medida: string }>>([])
  const [movimientos, setMovimientos] = useState<MovimientoBodega[]>([])

  const [movimientoForm, setMovimientoForm] = useState<MovimientoForm>({
    tipoMovimiento: 'ENTRADA_COMPRA',
    proyectoRenglonId: '',
    insumoId: undefined,
    cantidad: 0,
    fechaMovimiento: new Date().toISOString().slice(0, 10),
    recibidoPor: '',
  })

  const [filtroTipo, setFiltroTipo] = useState<TipoMovimientoBodega | 'TODOS'>('TODOS')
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

          const map = new Map<string, ProyectoRenglonMaterial[]>()
          for (const r of rengs) {
            const mats = await almacenConstruccionOffline.obtenerMaterialesRenglon(r.id)
            map.set(r.id, mats)
          }
          setMaterialesMap(map)

          const ins = await almacenConstruccionOffline.obtenerInsumos()
          setInsumos(ins.map((i) => ({ id: i.id, codigo: i.codigo, nombre: i.nombre, unidad_medida: i.unidad_medida })))

          const mbs = await almacenConstruccionOffline.obtenerMovimientosBodega(pid)
          setMovimientos(mbs)
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error cargando datos de bodega')
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Cálculo de stock por renglón
  // =========================================================================

  const stockPorRenglon = useMemo<StockRenglon[]>(() => {
    return renglones.map((r) => {
      const mvs = movimientos.filter((m) => m.proyecto_renglon_id === r.id)
      let comprado = 0
      let despachado = 0
      let devuelto = 0
      for (const m of mvs) {
        switch (m.tipo_movimiento) {
          case 'ENTRADA_COMPRA':
            comprado += m.cantidad
            break
          case 'SALIDA_A_OBRA':
            despachado += m.cantidad
            break
          case 'DEVOLUCION_BODEGA':
            devuelto += m.cantidad
            break
        }
      }
      const materiales = materialesMap.get(r.id) ?? []
      const requerido = materiales.reduce((sum, m) => sum + m.cantidad_total_requerida, 0)
      return {
        proyectoRenglonId: r.id,
        renglonNombre: r.nombre,
        unidadMedida: r.unidad_medida,
        comprado,
        despachado,
        devuelto,
        saldo: Math.max(0, comprado - despachado + devuelto),
        requerido,
      }
    })
  }, [renglones, movimientos, materialesMap])

  // =========================================================================
  // Manejo de formulario de movimiento
  // =========================================================================

  const actualizarCampo = <K extends keyof MovimientoForm>(
    key: K,
    value: MovimientoForm[K],
  ) => {
    setMovimientoForm((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }

  const cambiarRenglon = (renglonId: string) => {
    setMovimientoForm((prev) => ({ ...prev, proyectoRenglonId: renglonId, insumoId: undefined }))
  }

  const validarMovimiento = (): boolean => {
    const f = movimientoForm
    if (!f.proyectoRenglonId) {
      setError('Debe seleccionar un renglón de presupuesto.')
      return false
    }
    if (!f.cantidad || f.cantidad <= 0) {
      setError('La cantidad debe ser mayor a 0.')
      return false
    }
    if (!f.fechaMovimiento) {
      setError('La fecha es obligatoria.')
      return false
    }
    if (f.tipoMovimiento === 'SALIDA_A_OBRA' && !f.recibidoPor.trim()) {
      setError('Para salidas a obra indique quién recibe el material.')
      return false
    }
    setError(null)
    return true
  }

  const handleGuardarMovimiento = async () => {
    if (!proyecto) return
    if (!validarMovimiento()) return

    setGuardando(true)
    try {
      const ahora = new Date().toISOString()

      const movimiento: MovimientoBodega = {
        id: `mov-bod-${Date.now()}`,
        proyecto_id: proyecto.id,
        proyecto_renglon_id: movimientoForm.proyectoRenglonId,
        insumo_id: movimientoForm.insumoId,
        tipo_movimiento: movimientoForm.tipoMovimiento,
        cantidad: movimientoForm.cantidad,
        recibido_por: movimientoForm.recibidoPor.trim() || undefined,
        fecha_movimiento: movimientoForm.fechaMovimiento,
        created_at: ahora,
      }

      await almacenConstruccionOffline.guardarMovimientoBodega(movimiento)

      const mbs = await almacenConstruccionOffline.obtenerMovimientosBodega(proyecto.id)
      setMovimientos(mbs)

      setMovimientoForm({
        tipoMovimiento: 'ENTRADA_COMPRA',
        proyectoRenglonId: '',
        insumoId: undefined,
        cantidad: 0,
        fechaMovimiento: new Date().toISOString().slice(0, 10),
        recibidoPor: '',
      })
      setGuardando(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error guardando movimiento')
      setGuardando(false)
    }
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const tipoLabel = (tipo: TipoMovimientoBodega) =>
    TIPO_MOVIMIENTO_OPTIONS.find((o) => o.value === tipo)?.label ?? tipo

  const tipoColor = (tipo: TipoMovimientoBodega) => {
    switch (tipo) {
      case 'ENTRADA_COMPRA': return 'text-emerald-700 bg-emerald-50 border-emerald-200'
      case 'SALIDA_A_OBRA': return 'text-blue-700 bg-blue-50 border-blue-200'
      case 'DEVOLUCION_BODEGA': return 'text-amber-700 bg-amber-50 border-amber-200'
      case 'AJUSTE_INVENTARIO': return 'text-slate-700 bg-slate-100 border-slate-200'
    }
  }

  const movimientosFiltrados = movimientos.filter((m) => {
    if (filtroTipo !== 'TODOS' && m.tipo_movimiento !== filtroTipo) return false
    if (filtroRenglon && m.proyecto_renglon_id !== filtroRenglon) return false
    return true
  })

  const totalEntradas = movimientosFiltrados
    .filter((m) => m.tipo_movimiento === 'ENTRADA_COMPRA')
    .reduce((sum, m) => sum + m.cantidad, 0)
  const totalSalidas = movimientosFiltrados
    .filter((m) => m.tipo_movimiento === 'SALIDA_A_OBRA')
    .reduce((sum, m) => sum + m.cantidad, 0)

  const renglonOptions = renglones.map((r) => ({ value: r.id, label: r.nombre }))
  const insumoOptions = insumos.map((i) => ({ value: i.id, label: `${i.codigo} · ${i.nombre}` }))

  const round4 = (value: number): number =>
    Math.round(value * 10000) / 10000

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando bodega…</p>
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
            <h1 className="text-lg font-bold text-slate-900">Bodega y almacén</h1>
            <p className="text-xs text-slate-500">
              Movimientos de materiales · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGuardarMovimiento}
          disabled={guardando || !movimientoForm.proyectoRenglonId || !movimientoForm.cantidad}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            guardando || !movimientoForm.proyectoRenglonId || !movimientoForm.cantidad
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {guardando ? 'Guardando…' : 'Registrar movimiento'}
        </button>
      </div>

      {/* Métricas de stock general */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric
          label="Entradas (compras)"
          value={formatNumber(totalEntradas, 4)}
          trendColor="neutral"
          icon="↗️"
        />
        <CompactMetric
          label="Salidas a obra"
          value={formatNumber(totalSalidas, 4)}
          trendColor="neutral"
          icon="↘️"
        />
        <CompactMetric
          label="Saldo total"
          value={formatNumber(totalEntradas - totalSalidas, 4)}
          trendColor="neutral"
          icon="📦"
        />
        <CompactMetric
          label="Movimientos"
          value={movimientosFiltrados.length.toString()}
          trendColor="neutral"
          icon="🔄"
        />
      </div>

      {/* Stock por renglón */}
      <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Stock por renglón</h2>
        </div>
        <DataTable
          data={stockPorRenglon as unknown as Record<string, unknown>[]}
          keyField="proyectoRenglonId"
          columns={[
            { key: 'renglonNombre', header: 'Renglón', minWidth: 200 },
            { key: 'unidadMedida', header: 'Unidad', width: 90, align: 'center' },
            { key: 'requerido', header: 'Requerido APU', width: 110, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
            { key: 'comprado', header: 'Comprado', width: 100, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
            { key: 'despachado', header: 'Despachado', width: 100, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
            { key: 'devuelto', header: 'Devuelto', width: 100, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
            { key: 'saldo', header: 'Saldo', width: 100, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
          ]}
          emptyMessage="No hay renglones con stock."
          emptyIcon="📦"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel izquierdo: formulario de movimiento */}
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Nuevo movimiento</h2>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Tipo de movimiento
                </label>
                <select
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={movimientoForm.tipoMovimiento}
                  onChange={(e) => actualizarCampo('tipoMovimiento', e.target.value as TipoMovimientoBodega)}
                >
                  {TIPO_MOVIMIENTO_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Renglón de presupuesto
                </label>
                <select
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={movimientoForm.proyectoRenglonId}
                  onChange={(e) => cambiarRenglon(e.target.value)}
                >
                  <option value="">— Seleccionar renglón —</option>
                  {renglonOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Insumo
                </label>
                <select
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={movimientoForm.insumoId ?? ''}
                  onChange={(e) => actualizarCampo('insumoId', e.target.value || undefined)}
                >
                  <option value="">— Seleccionar insumo —</option>
                  {insumoOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Cantidad
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  className={`block w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                    error ? 'border-rose-500' : 'border-slate-300'
                  } focus:ring-2 focus:ring-teal-500 outline-none`}
                  value={movimientoForm.cantidad}
                  onChange={(e) => actualizarCampo('cantidad', Number(e.target.value) || 0)}
                  placeholder="0.0000"
                />
                {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Fecha del movimiento
                </label>
                <input
                  type="date"
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={movimientoForm.fechaMovimiento}
                  onChange={(e) => actualizarCampo('fechaMovimiento', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Recibido / entregado por
                </label>
                <input
                  type="text"
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={movimientoForm.recibidoPor}
                  onChange={(e) => actualizarCampo('recibidoPor', e.target.value)}
                  placeholder="Nombre del responsable"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel central: tabla de movimientos */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Movimientos de bodega</h2>
            </div>
            <div className="flex gap-2">
              <select
                className="rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-2 py-1 text-xs text-slate-700 focus:ring-2 focus:ring-teal-500 outline-none"
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as TipoMovimientoBodega | 'TODOS')}
              >
                <option value="TODOS">Todos los tipos</option>
                {TIPO_MOVIMIENTO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <select
                className="rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-2 py-1 text-xs text-slate-700 focus:ring-2 focus:ring-teal-500 outline-none"
                value={filtroRenglon}
                onChange={(e) => setFiltroRenglon(e.target.value)}
              >
                <option value="">Todos los renglones</option>
                {renglonOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DataTable
            data={movimientosFiltrados as unknown as Record<string, unknown>[]}
            keyField="id"
            columns={[
              { key: 'fecha_movimiento', header: 'Fecha', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
              { key: 'tipo_movimiento', header: 'Tipo', width: 120, align: 'center', render: (v, row) => {
                const tipo = String(v ?? '') as TipoMovimientoBodega
                const color = tipoColor(tipo)
                return (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                    {tipoLabel(tipo)}
                  </span>
                )
              }},
              { key: 'cantidad', header: 'Cantidad', width: 100, align: 'right', render: (v) => formatNumber(Number(v ?? 0), 4) },
              { key: 'recibido_por', header: 'Responsable', minWidth: 140, render: (v) => String(v ?? '—') },
              { key: 'created_at', header: 'Registrado', width: 120, align: 'center', render: (v) => formatRelative(String(v ?? '')) },
            ]}
            emptyMessage="No hay movimientos de bodega registrados."
            emptyIcon="📦"
            className="mt-0"
            style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
          />
        </div>
      </div>

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
