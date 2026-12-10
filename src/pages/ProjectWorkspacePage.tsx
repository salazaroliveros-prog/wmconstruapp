/**
 * ProjectWorkspacePage - Espacio de trabajo de un proyecto.
 * Panel principal con KPIs, información del proyecto, actividad reciente y
 * acciones rápidas. Usa la capa de persistencia offline-first y los cálculos
 * de dominio (APU, balance, planillas).
 */

import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { almacenConstruccionOffline } from '../persistence/construction-store'
import { formatCurrency, formatDate, formatRelative, currentPeriodLabel } from '../lib/format'
import { formatUnitPrice } from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'
import type { Proyecto, ProyectoRenglon, MovimientoFinanciero } from '../domain/entities'

export default function ProjectWorkspacePage() {
  const { id: proyectoId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [presupuestoVersion, setPresupuestoVersion] = useState<number>(0)
  const [costoDirectoTotal, setCostoDirectoTotal] = useState<number>(0)
  const [precioVentaTotal, setPrecioVentaTotal] = useState<number>(0)
  const [totalGastos, setTotalGastos] = useState<number>(0)
  const [balanceNeto, setBalanceNeto] = useState<number>(0)
  const [avanceFisico, setAvanceFisico] = useState<number>(0)
  const [renglones, setRenglones] = useState<ProyectoRenglon[]>([])
  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[]>([])
  const [cargando, setCargando] = useState(true)

  const cargarDatos = useCallback(async () => {
    if (!proyectoId) return
    setCargando(true)
    try {
      const p = await almacenConstruccionOffline.obtenerProyectoPorId(proyectoId)
      setProyecto(p ?? null)

      const pres = await almacenConstruccionOffline.obtenerPresupuestos(proyectoId)
      const ultimo = pres.sort((a, b) => b.version - a.version)[0]
      if (ultimo) {
        setPresupuestoVersion(ultimo.version)
        setCostoDirectoTotal(ultimo.costo_directo_total ?? 0)
        setPrecioVentaTotal(ultimo.precio_venta_total ?? 0)
      }

      const rengs = await almacenConstruccionOffline.obtenerRenglones(proyectoId)
      setRenglones(rengs)

      const movs = await almacenConstruccionOffline.obtenerMovimientosFinancieros(proyectoId)
      setMovimientos(movs)

      const totalGasto = movs
        .filter((m) => m.tipo === 'GASTO')
        .reduce((acc, m) => acc + m.monto, 0)
      setTotalGastos(totalGasto)

      const balance = precioVentaTotal - totalGasto
      setBalanceNeto(balance)

      const avance = renglones.length
        ? renglones.reduce((acc, r) => acc + r.porcentaje_avance_fisico, 0) / renglones.length
        : 0
      setAvanceFisico(avance)
    } catch {
      // Error silencioso; la UI muestra valores por defecto.
    } finally {
      setCargando(false)
    }
  }, [proyectoId, precioVentaTotal, renglones])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-teal-200 border-t-teal-700 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Cargando proyecto…</p>
        </div>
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

  const balanceLabel = balanceNeto >= 0 ? 'Superávit' : 'Déficit'
  const balanceColor = balanceNeto >= 0 ? 'success' : 'danger'

  // Calcular alertas específicas del proyecto
  const projectAlerts = {
    presupuestoExcedido: totalGastos > precioVentaTotal && proyecto.estado === 'EN_EJECUCION',
    bajoAvance: avanceFisico < 30 && proyecto.estado === 'EN_EJECUCION',
    sinRenglones: renglones.length === 0 && proyecto.estado === 'EN_EJECUCION',
    renglonesAtrasados: renglones.filter((r) => r.porcentaje_avance_fisico < 50 && r.estado_ejecucion !== 'COMPLETADO').length,
    balanceNegativo: balanceNeto < 0,
  }

  return (
    <div className="space-y-4">
      {/* Alertas del proyecto */}
      {(projectAlerts.presupuestoExcedido || projectAlerts.bajoAvance || projectAlerts.sinRenglones || projectAlerts.renglonesAtrasados > 0 || projectAlerts.balanceNegativo) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg">⚠️</span>
            <h3 className="text-sm font-bold text-amber-900">Alertas del proyecto</h3>
          </div>
          <ul className="space-y-2 text-xs text-amber-800">
            {projectAlerts.presupuestoExcedido && (
              <li className="flex items-center gap-2">
                <span>📉</span>
                <span>Los gastos exceden el presupuesto del proyecto ({formatCurrency(totalGastos)} vs {formatCurrency(precioVentaTotal)})</span>
              </li>
            )}
            {projectAlerts.bajoAvance && (
              <li className="flex items-center gap-2">
                <span>📊</span>
                <span>Avance físico bajo ({avanceFisico.toFixed(1)}%) para un proyecto en ejecución</span>
              </li>
            )}
            {projectAlerts.sinRenglones && (
              <li className="flex items-center gap-2">
                <span>🧱</span>
                <span>El proyecto no tiene renglones de presupuesto asignados</span>
              </li>
            )}
            {projectAlerts.renglonesAtrasados > 0 && (
              <li className="flex items-center gap-2">
                <span>⏰</span>
                <span>{projectAlerts.renglonesAtrasados} renglón(es) con ejecución atrasada</span>
              </li>
            )}
            {projectAlerts.balanceNegativo && (
              <li className="flex items-center gap-2">
                <span>💰</span>
                <span>Balance financiero negativo ({formatCurrency(balanceNeto)})</span>
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo style={{ width: 40, height: 40 }} />
            <div>
              <h1 className="text-lg font-bold text-slate-900">{proyecto.nombre_proyecto}</h1>
              <p className="text-xs text-slate-500">
                {proyecto.codigo_proyecto} · {proyecto.municipio}, {proyecto.departamento_id}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                proyecto.estado === 'EN_EJECUCION'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : proyecto.estado === 'FINALIZADO'
                    ? 'border-slate-200 bg-slate-100 text-slate-700'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {proyecto.estado}
            </span>
            <span className="rounded bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-900 border border-teal-200">
              {proyecto.tipologia}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-500">Presupuesto venta</p>
            <p className="text-base font-bold text-slate-900 font-mono tabular-nums">{formatCurrency(precioVentaTotal)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-500">Costo directo</p>
            <p className="text-base font-bold text-slate-900 font-mono tabular-nums">{formatCurrency(costoDirectoTotal)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-500">Gastos registrados</p>
            <p className="text-base font-bold text-slate-900 font-mono tabular-nums">{formatCurrency(totalGastos)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] uppercase font-semibold text-slate-500">{balanceLabel}</p>
            <p className={`text-base font-bold font-mono tabular-nums ${balanceColor === 'success' ? 'text-emerald-700' : 'text-rose-700'}`}>
              {formatCurrency(Math.abs(balanceNeto))}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric
          label="Avance físico"
          value={`${avanceFisico.toFixed(1)}%`}
          trend={`${avanceFisico >= 50 ? '+' : ''}${avanceFisico.toFixed(1)}% vs plan`}
          trendColor={avanceFisico >= 75 ? 'success' : avanceFisico >= 40 ? 'warning' : 'danger'}
          icon="📈"
        />
        <CompactMetric
          label="Presupuesto APU"
          value={formatCurrency(precioVentaTotal)}
          trend={`Versión ${presupuestoVersion}`}
          trendColor="neutral"
          icon="📊"
        />
        <CompactMetric
          label="Saldo disponible"
          value={formatCurrency(Math.max(0, balanceNeto))}
          trend={balanceNeto >= 0 ? 'Positivo' : 'Negativo'}
          trendColor={balanceColor}
          icon="💰"
        />
        <CompactMetric
          label="Renglones"
          value={renglones.length.toString()}
          trend={`${renglones.filter((r) => r.estado_ejecucion === 'COMPLETADO').length} completados`}
          trendColor="neutral"
          icon="🧱"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <a
          href="/budgets"
          className="block rounded-xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Presupuesto APU</div>
          <div className="text-sm font-semibold text-slate-900">Editar renglones y APU</div>
        </a>
        <a
          href="/expenses"
          className="block rounded-xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Compras</div>
          <div className="text-sm font-semibold text-slate-900">Registrar compras a proveedores</div>
        </a>
        <a
          href="/finances"
          className="block rounded-xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Balance financiero</div>
          <div className="text-sm font-semibold text-slate-900">Ingresos y gastos del proyecto</div>
        </a>
        <a
          href="/staff"
          className="block rounded-xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Asistencia</div>
          <div className="text-sm font-semibold text-slate-900">Control de personal y planillas</div>
        </a>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Renglones del presupuesto</h2>
          <Link
            to="/budgets"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ver todo →
          </Link>
        </div>
        <DataTable
          data={renglones.slice(0, 8) as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'orden_cronologico', header: 'Ord.', width: 40, align: 'center' },
            { key: 'fase_constructiva', header: 'Fase constructiva', minWidth: 140 },
            { key: 'nombre', header: 'Descripción', minWidth: 200 },
            { key: 'unidad_medida', header: 'Unidad', width: 70, align: 'center' },
            {
              key: 'cantidad_presupuestada',
              header: 'Cant.',
              width: 70,
              align: 'right',
              render: (v) => Number(v ?? 0).toLocaleString('es-GT', {
                minimumFractionDigits: 4,
                maximumFractionDigits: 4,
              }),
            },
            {
              key: 'precio_unitario_venta',
              header: 'P.U. Venta',
              width: 90,
              align: 'right',
              render: (v) => formatUnitPrice({ amount: Number(v ?? 0), currency: 'GTQ' }),
            },
            {
              key: 'subtotal_venta',
              header: 'Subtotal',
              width: 90,
              align: 'right',
              render: (v) => formatCurrency(Number(v ?? 0)),
            },
            {
              key: 'porcentaje_avance_fisico',
              header: 'Avance',
              width: 70,
              align: 'center',
              render: (v) => `${Number(v ?? 0).toFixed(0)}%`,
            },
          ]}
          emptyMessage="No hay renglones presupuestados aún."
          emptyIcon="🧱"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
        {renglones.length > 8 && (
          <div className="px-4 py-2 text-[11px] text-slate-500 text-right">
            Mostrando 8 de {renglones.length} renglones.{' '}
            <Link to="/budgets" className="text-teal-700 font-semibold hover:underline">
              Ver todos
            </Link>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Movimientos financieros recientes</h2>
          <Link
            to="/finances"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ver todo →
          </Link>
        </div>
        <DataTable
          data={movimientos.slice(0, 8) as unknown as Record<string, unknown>[]}
          keyField="id"
          columns={[
            { key: 'fecha', header: 'Fecha', width: 100, align: 'center', render: (v) => formatDate(String(v ?? '')) },
            { key: 'concepto', header: 'Concepto', minWidth: 180 },
            { key: 'tipo', header: 'Tipo', width: 70, align: 'center', render: (v) => (v === 'INGRESO' ? '⬇ Ingreso' : '⬆ Gasto') },
            { key: 'monto', header: 'Monto', width: 90, align: 'right', render: (v) => formatCurrency(Number(v ?? 0)) },
            { key: 'metodo_pago', header: 'Método', width: 80, align: 'center', render: (v) => String(v ?? '—') },
          ]}
          emptyMessage="No hay movimientos registrados."
          emptyIcon="💸"
          className="mt-0"
          style={{ border: 'none', borderRadius: 0, boxShadow: 'none', background: 'transparent' }}
        />
        {movimientos.length > 8 && (
          <div className="px-4 py-2 text-[11px] text-slate-500 text-right">
            Mostrando 8 de {movimientos.length} movimientos.{' '}
            <Link to="/finances" className="text-teal-700 font-semibold hover:underline">
              Ver todos
            </Link>
          </div>
        )}
      </div>

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
