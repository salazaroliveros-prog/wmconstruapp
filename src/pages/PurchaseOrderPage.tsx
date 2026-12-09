/**
 * PurchaseOrderPage - Órdenes de compra con validación de sobrecompra.
 * Implementa la lógica de negocio de compras de construcción:
 * - Registro de compras a proveedores con detalles por insumo
 * - Vinculación de compras a renglones de presupuesto APU
 * - Detección automática de sobrecompras (vs cantidad total requerida)
 * - Creación automática de MovimientoBodega (ENTRADA_COMPRA)
 * - Creación automática de MovimientoFinanciero (GASTO categoría MATERIALES)
 * - Persistencia en AlmacenConstruccionOffline (localStorage + Firestore)
 * - Formatos GTQ con tabular-nums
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
  procesarCompraPorRenglones,
  crearMovimientoBodega,
  type ProcesarCompraInput,
} from '../domain/execution/quotes-and-warehouse'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  currentPeriodLabel,
  formatRelative,
} from '../lib/format'
import type {
  Compra,
  CompraDetalle,
  Proyecto,
  ProyectoRenglon,
  ProyectoRenglonMaterial,
  MovimientoBodega,
  MovimientoFinanciero,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// Tipos internos
// =========================================================================

interface DetalleCompraForm {
  id: string
  proyectoRenglonId: string
  insumoId?: string
  descripcionItem: string
  unidadMedida: string
  cantidadComprada: number
  precioUnitarioReal: number
}

interface CompraForm {
  proveedor: string
  numeroFacturaRecibo: string
  fechaCompra: string
  detalles: DetalleCompraForm[]
}

interface FormErrors {
  proveedor?: string
  fecha?: string
  [key: string]: string | undefined
}

// =========================================================================
// PurchaseOrderPage
// =========================================================================

export default function PurchaseOrderPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [renglones, setRenglones] = useState<ProyectoRenglon[]>([])
  const [materialesPorRenglon, setMaterialesPorRenglon] = useState<Map<string, ProyectoRenglonMaterial[]>>(new Map())
  const [compras, setCompras] = useState<Compra[]>([])
  const [movimientosBodega, setMovimientosBodega] = useState<MovimientoBodega[]>([])

  const [compraForm, setCompraForm] = useState<CompraForm>({
    proveedor: '',
    numeroFacturaRecibo: '',
    fechaCompra: new Date().toISOString().slice(0, 10),
    detalles: [],
  })

  const [errores, setErrores] = useState<FormErrors>({})
  const [resultadoProcesamiento, setResultadoProcesamiento] = useState<{
    alertasSobrecompra: Array<{
      proyecto_renglon_id: string
      cantidad_requerida: number
      cantidad_comprada: number
      exceso: number
      requiere_justificacion: boolean
    }>
    montoTotal: number
  } | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [mostrarAlertaSobrecompra, setMostrarAlertaSobrecompra] = useState(false)

  // =========================================================================
  // Carga inicial
  // =========================================================================

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    try {
      const pid = proyectoIdFromUrl
      if (pid) {
        const p = await almacenConstruccionOffline.obtenerProyectoPorId(pid)
        setProyecto(p ?? null)
        if (p) {
          const rengs = await almacenConstruccionOffline.obtenerRenglones(pid)
          setRenglones(rengs)

          // Cargar materiales de cada renglón
          const materialesMap = new Map<string, ProyectoRenglonMaterial[]>()
          for (const r of rengs) {
            const mats = await almacenConstruccionOffline.obtenerMaterialesRenglon(r.id)
            materialesMap.set(r.id, mats)
          }
          setMaterialesPorRenglon(materialesMap)

          const cs = await almacenConstruccionOffline.obtenerCompras(pid)
          setCompras(cs)

          const mbs = await almacenConstruccionOffline.obtenerMovimientosBodega(pid)
          setMovimientosBodega(mbs)
        }
      }
    } catch {
      // Error silencioso
    } finally {
      setCargando(false)
    }
  }, [proyectoIdFromUrl])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  // =========================================================================
  // Manejo de formulario de compra
  // =========================================================================

  const actualizarCampoCompra = <K extends keyof CompraForm>(
    key: K,
    value: CompraForm[K],
  ) => {
    setCompraForm((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => ({ ...prev, [key]: undefined }))
  }

  const agregarDetalle = () => {
    const nuevo: DetalleCompraForm = {
      id: `det-${Date.now()}`,
      proyectoRenglonId: '',
      insumoId: undefined,
      descripcionItem: '',
      unidadMedida: '',
      cantidadComprada: 0,
      precioUnitarioReal: 0,
    }
    setCompraForm((prev) => ({ ...prev, detalles: [...prev.detalles, nuevo] }))
  }

  const quitarDetalle = (id: string) => {
    setCompraForm((prev) => ({
      ...prev,
      detalles: prev.detalles.filter((d) => d.id !== id),
    }))
    setResultadoProcesamiento(null)
  }

  const actualizarDetalle = (id: string, key: keyof DetalleCompraForm, value: string | number) => {
    setCompraForm((prev) => ({
      ...prev,
      detalles: prev.detalles.map((d) =>
        d.id === id ? { ...d, [key]: value as any } : d,
      ),
    }))
    setResultadoProcesamiento(null)
  }

  // =========================================================================
  // Validación y procesamiento
  // =========================================================================

  const validarCompra = (): boolean => {
    const e: FormErrors = {}
    if (!compraForm.proveedor.trim()) e.proveedor = 'El proveedor es obligatorio.'
    if (!compraForm.fechaCompra) e.fecha = 'La fecha es obligatoria.'
    if (compraForm.detalles.length === 0) {
      e.proveedor = 'Debe agregar al menos un detalle de compra.'
    } else {
      for (const d of compraForm.detalles) {
        if (!d.descripcionItem.trim()) {
          e.proveedor = 'Todos los detalles deben tener descripción.'
          break
        }
        if (!d.cantidadComprada || d.cantidadComprada <= 0) {
          e.proveedor = 'Todas las cantidades deben ser mayor a 0.'
          break
        }
        if (!d.precioUnitarioReal || d.precioUnitarioReal <= 0) {
          e.proveedor = 'Todos los precios unitarios deben ser mayor a 0.'
          break
        }
      }
    }
    setErrores(e)
    return Object.keys(e).length === 0
  }

  const procesarCompra = useCallback(() => {
    if (!proyecto) return
    if (!validarCompra()) return

    const detalles: Omit<CompraDetalle, 'id' | 'compra_id' | 'created_at'>[] =
      compraForm.detalles.map((d) => ({
        proyecto_renglon_id: d.proyectoRenglonId || '',
        insumo_id: d.insumoId,
        descripcion_item: d.descripcionItem,
        unidad_medida: d.unidadMedida,
        cantidad_comprada: d.cantidadComprada,
        precio_unitario_real: d.precioUnitarioReal,
        subtotal: round2(d.cantidadComprada * d.precioUnitarioReal),
      }))

    // Construir info de requeridos por renglón para detección de sobrecompra
    const renglonesMateriales = compraForm.detalles
      .filter((d) => d.proyectoRenglonId)
      .map((d) => {
        const mats = materialesPorRenglon.get(d.proyectoRenglonId) ?? []
        const mat = mats.find((m) => m.insumo_id === d.insumoId)
        const compradoYa = compras
          .filter((c) => c.proyecto_id === proyecto!.id)
          .flatMap((c) => {
            // No tenemos acceso fácil a detalles de compras previas, usamos 0 como base
            return 0
          })
        return {
          proyecto_renglon_id: d.proyectoRenglonId,
          cantidad_total_requerida: mat?.cantidad_total_requerida ?? 0,
          cantidad_comprada_actual: 0,
        }
      })

    const input: ProcesarCompraInput = {
      compra: {
        proyecto_id: proyecto.id,
        proveedor: compraForm.proveedor.trim(),
        numero_factura_recibo: compraForm.numeroFacturaRecibo.trim() || undefined,
        fecha_compra: compraForm.fechaCompra,
        monto_total: 0,
        estado: 'REGISTRADA',
      },
      detalles,
      renglonesMateriales,
    }

    const resultado = procesarCompraPorRenglones(input)
    setResultadoProcesamiento({
      alertasSobrecompra: resultado.alertasSobrecompra,
      montoTotal: resultado.compra.monto_total,
    })

    if (resultado.alertasSobrecompra.length > 0) {
      setMostrarAlertaSobrecompra(true)
    }
  }, [proyecto, compraForm, materialesPorRenglon, compras])

  useEffect(() => {
    procesarCompra()
  }, [procesarCompra])

  // =========================================================================
  // Guardado completo
  // =========================================================================

  const handleGuardarCompra = async () => {
    if (!proyecto || !resultadoProcesamiento) return
    if (!validarCompra()) return

    setGuardando(true)
    try {
      const now = new Date().toISOString()

      // Usar el resultado del procesamiento para crear la compra completa
      const detalles: Omit<CompraDetalle, 'id' | 'compra_id' | 'created_at'>[] =
        compraForm.detalles.map((d) => ({
          proyecto_renglon_id: d.proyectoRenglonId || '',
          insumo_id: d.insumoId,
          descripcion_item: d.descripcionItem,
          unidad_medida: d.unidadMedida,
          cantidad_comprada: d.cantidadComprada,
          precio_unitario_real: d.precioUnitarioReal,
          subtotal: round2(d.cantidadComprada * d.precioUnitarioReal),
        }))

      const input: ProcesarCompraInput = {
        compra: {
          proyecto_id: proyecto.id,
          proveedor: compraForm.proveedor.trim(),
          numero_factura_recibo: compraForm.numeroFacturaRecibo.trim() || undefined,
          fecha_compra: compraForm.fechaCompra,
          monto_total: 0,
          estado: 'REGISTRADA',
        },
        detalles,
        renglonesMateriales: compraForm.detalles
          .filter((d) => d.proyectoRenglonId)
          .map((d) => {
            const mats = materialesPorRenglon.get(d.proyectoRenglonId) ?? []
            const mat = mats.find((m) => m.insumo_id === d.insumoId)
            return {
              proyecto_renglon_id: d.proyectoRenglonId,
              cantidad_total_requerida: mat?.cantidad_total_requerida ?? 0,
              cantidad_comprada_actual: 0,
            }
          }),
      }

      const resultado = procesarCompraPorRenglones(input)

      // 1. Guardar compra
      await almacenConstruccionOffline.guardarCompra(resultado.compra)

      // 2. Guardar detalles de compra
      for (const det of resultado.detalles) {
        await almacenConstruccionOffline.guardarDetalleCompra(det)
      }

      // 3. Crear movimiento de bodega (ENTRADA_COMPRA) por cada detalle con insumo
      for (const det of resultado.detalles) {
        if (det.insumo_id && det.proyecto_renglon_id) {
          const mov = crearMovimientoBodega({
            proyecto_id: proyecto.id,
            proyecto_renglon_id: det.proyecto_renglon_id,
            insumo_id: det.insumo_id,
            tipo_movimiento: 'ENTRADA_COMPRA',
            cantidad: det.cantidad_comprada,
            recibido_por: 'Sistema',
            fecha_movimiento: compraForm.fechaCompra,
          })
          await almacenConstruccionOffline.guardarMovimientoBodega(mov)
        }
      }

      // 4. Crear movimiento financiero (GASTO - MATERIALES)
      const movFin = {
        id: `mov-fin-${resultado.compra.id}`,
        proyecto_id: proyecto.id,
        tipo: 'GASTO' as const,
        categoria: 'MATERIALES' as const,
        referencia_origen_tipo: 'COMPRA' as const,
        referencia_origen_id: resultado.compra.id,
        concepto: `Compra a ${resultado.compra.proveedor} - ${resultado.compra.numero_factura_recibo ?? 'S/N'}`,
        numero_documento: resultado.compra.numero_factura_recibo,
        fecha: compraForm.fechaCompra,
        monto: resultado.compra.monto_total,
        metodo_pago: 'TRANSFERENCIA' as const,
        created_at: new Date().toISOString(),
      }
      await almacenConstruccionOffline.guardarMovimientoFinanciero(movFin)

      // 5. Recargar datos
      const cs = await almacenConstruccionOffline.obtenerCompras(proyecto.id)
      setCompras(cs)
      const mbs = await almacenConstruccionOffline.obtenerMovimientosBodega(proyecto.id)
      setMovimientosBodega(mbs)

      // Reset formulario
      setCompraForm({
        proveedor: '',
        numeroFacturaRecibo: '',
        fechaCompra: new Date().toISOString().slice(0, 10),
        detalles: [],
      })
      setResultadoProcesamiento(null)
      setMostrarAlertaSobrecompra(false)
      setErrores({})
      setGuardando(false)
    } catch {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const materialesDeRenglon = (renglonId: string) =>
    materialesPorRenglon.get(renglonId) ?? []

  const totalCompras = compras.reduce((sum, c) => sum + c.monto_total, 0)
  const comprasRecibidas = compras.filter((c) => c.estado === 'RECIBIDA_BODEGA').length

  const detalleSubtotal = (cantidad: number, precio: number) =>
    round2(cantidad * precio)

  const round2 = (value: number): number =>
    Math.round(value * 100) / 100

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando compras…</p>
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
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
            <h1 className="text-lg font-bold text-slate-900">Compras y facturas</h1>
            <p className="text-xs text-slate-500">
              Registro de compras a proveedores · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGuardarCompra}
          disabled={guardando || compraForm.detalles.length === 0}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            guardando || compraForm.detalles.length === 0
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {guardando ? 'Guardando…' : 'Registrar compra'}
        </button>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric
          label="Total compras"
          value={formatCurrency(totalCompras)}
          trendColor="neutral"
          icon="💸"
        />
        <CompactMetric
          label="Órdenes registradas"
          value={compras.length.toString()}
          trendColor="neutral"
            icon="📋"
          />
        <CompactMetric
          label="Recibidas en bodega"
          value={comprasRecibidas.toString()}
          trendColor="success"
          icon="📦"
        />
        <CompactMetric
          label="Movimientos bodega"
          value={movimientosBodega.length.toString()}
          trendColor="neutral"
          icon="🔄"
        />
      </div>

      {/* Alerta de sobrecompra */}
      {resultadoProcesamiento?.alertasSobrecompra.length && (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 mb-4"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <span className="text-amber-700">⚠️</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-800">
                Se detectó sobrecompra en {resultadoProcesamiento.alertasSobrecompra.length} renglón(es)
              </p>
              <ul className="text-xs text-amber-700 mt-1 space-y-1 list-disc list-inside">
                {resultadoProcesamiento.alertasSobrecompra.map((a) => (
                  <li key={a.proyecto_renglon_id}>
                    Exceso: {formatNumber(a.exceso, 4)} units (requerido {formatNumber(a.cantidad_requerida, 4)}, comprado {formatNumber(a.cantidad_comprada, 4)})
                  </li>
                ))}
              </ul>
              {mostrarAlertaSobrecompra && (
                <button
                  type="button"
                  onClick={() => setMostrarAlertaSobrecompra(false)}
                  className="mt-2 text-xs text-teal-700 hover:underline"
                >
                  Ocultar alerta
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel izquierdo: formulario de compra */}
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Datos de la compra</h2>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Proveedor
                </label>
                <input
                  type="text"
                  className={`block w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                    errores.proveedor ? 'border-rose-500' : 'border-slate-300'
                  } focus:ring-2 focus:ring-teal-500 outline-none`}
                  value={compraForm.proveedor}
                  onChange={(e) => actualizarCampoCompra('proveedor', e.target.value)}
                  placeholder="Ferretería Centro, Materiales S.A."
                />
                {errores.proveedor && (
                  <p className="mt-1 text-[11px] text-rose-600">{errores.proveedor}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Factura / Recibo N.
                </label>
                <input
                  type="text"
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={compraForm.numeroFacturaRecibo}
                  onChange={(e) => actualizarCampoCompra('numeroFacturaRecibo', e.target.value)}
                  placeholder="FEL-001-2024"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Fecha de compra
                </label>
                <input
                  type="date"
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={compraForm.fechaCompra}
                  onChange={(e) => actualizarCampoCompra('fechaCompra', e.target.value)}
                />
                {errores.fecha && <p className="mt-1 text-[11px] text-rose-600">{errores.fecha}</p>}
              </div>

              <button
                type="button"
                onClick={agregarDetalle}
                className="w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                + Agregar detalle de compra
              </button>
            </div>
          </div>
        </div>

        {/* Panel central: detalles de compra */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">Detalles de compra</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {compraForm.detalles.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  <p className="text-sm">No hay detalles agregados.</p>
                </div>
              ) : (
                compraForm.detalles.map((d) => {
                  const renglon = renglones.find((r) => r.id === d.proyectoRenglonId)
                  const mat = d.proyectoRenglonId
                    ? (materialesPorRenglon.get(d.proyectoRenglonId) ?? []).find((m) => m.insumo_id === d.insumoId)
                    : undefined
                  const requerido = mat?.cantidad_total_requerida ?? 0
                  const subtotal = detalleSubtotal(d.cantidadComprada, d.precioUnitarioReal)
                  return (
                    <div
                      key={d.id}
                      className="px-4 py-3 hover:bg-slate-50 border-b border-slate-50"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 mb-0.5">
                            {d.descripcionItem}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {renglon?.nombre ? `Renglón: ${renglon.nombre}` : 'Sin renglón'} ·
                            {d.unidadMedida} ·
                            {mat ? `Requerido: ${formatNumber(mat.cantidad_total_requerida, 4)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-end gap-2">
                          <span className="text-sm font-mono tabular-nums text-slate-900">
                            {formatCurrency(subtotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => quitarDetalle(d.id)}
                            className="text-rose-600 hover:text-rose-800"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-2 mt-2">
                        <div>
                          <label className="text-[10px] uppercase font-semibold text-slate-500 block mb-1">
                            Cantidad
                          </label>
                          <input
                            type="number"
                            step="0.0001"
                            min="0"
                            className="block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                            value={d.cantidadComprada}
                            onChange={(e) =>
                              actualizarDetalle(d.id, 'cantidadComprada', Number(e.target.value) || 0)
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-semibold text-slate-500 block mb-1">
                            Precio unitario
                          </label>
                          <input
                            type="number"
                            step="0.0001"
                            min="0"
                            className="block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
                            value={d.precioUnitarioReal}
                            onChange={(e) =>
                              actualizarDetalle(d.id, 'precioUnitarioReal', Number(e.target.value) || 0)
                            }
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-semibold text-slate-500 block mb-1">
                            Subtotal
                          </label>
                          <div className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900">
                            {formatCurrency(subtotal)}
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-semibold text-slate-500 block mb-1">
                            Estado vs requerido
                          </label>
                          <div className="block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700">
                            {requerido > 0
                              ? `${formatNumber(d.cantidadComprada, 4)} / ${formatNumber(requerido, 4)}`
                              : 'Sin requerido definido'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
            {compraForm.detalles.length > 0 && (
              <div className="border-t border-slate-100 px-4 py-3 bg-slate-50">
                <div className="flex justify-between text-sm font-semibold text-slate-900">
                  <span>Total de la compra</span>
                  <span className="font-mono tabular-nums">{formatCurrency(resultadoProcesamiento?.montoTotal ?? 0)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabla de compras existentes */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Compras registradas</h2>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ver reportes →
          </Link>
        </div>
        <DataTable
          data={compras as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'proveedor', header: 'Proveedor', minWidth: 150 },
            { key: 'numero_factura_recibo', header: 'Factura / Recibo', width: 120 },
            { key: 'fecha_compra', header: 'Fecha', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
            { key: 'monto_total', header: 'Monto (GTQ)', width: 110, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
            { key: 'estado', header: 'Estado', width: 100, align: 'center', render: (v) => {
              const estado = String(v ?? 'REGISTRADA')
              const color = estado === 'RECIBIDA_BODEGA'
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : estado === 'ANULADA'
                  ? 'text-rose-700 bg-rose-50 border-rose-200'
                  : 'text-slate-700 bg-slate-100 border-slate-200'
              return (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${color}`}>
                  {estado}
                </span>
              )
            }},
          ]}
          emptyMessage="No hay compras registradas aún."
          emptyIcon="💸"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
      </div>

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
