/**
 * BudgetFormPage - Formulario dedicado de Presupuesto APU.
 * Implementa la lógica de negocio de Análisis de Precios Unitarios con:
 * - Selección de proyecto activo
 * - Catálogo de insumos (materiales, mano de obra, equipo)
 * - Factores departamentales de Guatemala (regionales)
 * - Explosión de materiales con desperdicio por renglón
 * - Cálculo automático con calcularPresupuestoAPU del dominio
 * - Persistencia en AlmacenConstruccionOffline (localStorage + Firestore)
 * - Formatos GTQ con tabular-nums
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import {
  almacenConstruccionOffline,
} from '../persistence/construction-store'
import {
  calcularPresupuestoAPU,
  calcularPrecioUnitarioAjustado,
  round2,
  round4,
  type APUCalculationInput,
} from '../domain/apu/calculator'
import {
  formatCurrency,
  formatNumber,
  currentPeriodLabel,
  formatRelative,
} from '../lib/format'
import {
  DEPARTMENTS,
  resolveDepartment,
  type DepartmentCost,
} from '../domain/departments'
import type {
  Insumo,
  Proyecto,
  ProyectoRenglon,
  Presupuesto,
  ProyectoRenglonMaterial,
  ResultadoCalculoAPU,
} from '../domain/entities'
import DataTable from '../components/DataTable'
import CompactMetric from '../components/CompactMetric'
import Logo from '../components/Logo'

// =========================================================================
// Tipos internos del formulario
// =========================================================================

interface MaterialLinea {
  insumoId: string
  insumoNombre: string
  cantidadUnitaria: number
  porcentajeDesperdicio: number
}

interface ManoObraLinea {
  insumoId: string
  insumoNombre: string
  cantidadUnitaria: number
}

interface EquipoLinea {
  insumoId: string
  insumoNombre: string
  cantidadUnitaria: number
}

interface RenglonForm {
  id: string
  ordenCronologico: number
  faseConstructiva: string
  nombre: string
  unidadMedida: string
  cantidadPresupuestada: number
  cuadrillasAsignadas: number
  rendimientoMoDiario: number
  materiales: MaterialLinea[]
  manoObra: ManoObraLinea[]
  equipo: EquipoLinea[]
}

interface FormErrors {
  nombre?: string
  unidadMedida?: string
  cantidad?: string
  cuadrillas?: string
  rendimiento?: string
  [key: string]: string | undefined
}

// =========================================================================
// BudgetFormPage
// =========================================================================

export default function BudgetFormPage() {
  const { id: proyectoIdFromUrl } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [departamento, setDepartamento] = useState<DepartmentCost | null>(null)
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([])
  const [renglonesExistentes, setRenglonesExistentes] = useState<ProyectoRenglon[]>([])

  // Estado del formulario de renglón
  const [renglonForm, setRenglonForm] = useState<RenglonForm>({
    id: `reng-${Date.now()}`,
    ordenCronologico: 1,
    faseConstructiva: '',
    nombre: '',
    unidadMedida: '',
    cantidadPresupuestada: 0,
    cuadrillasAsignadas: 1,
    rendimientoMoDiario: 8,
    materiales: [],
    manoObra: [],
    equipo: [],
  })

  const [renglones, setRenglones] = useState<RenglonForm[]>([])
  const [errores, setErrores] = useState<FormErrors>({})
  const [resultadoCalculo, setResultadoCalculo] = useState<ResultadoCalculoAPU | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [versionPresupuesto, setVersionPresupuesto] = useState(1)
  const [porcentajes, setPorcentajes] = useState({
    indirectos: 8,
    utilidad: 10,
    imprevistos: 5,
    impuestos: 12,
  })

  const insumosMap = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos])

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
          setDepartamento(resolveDepartment(p.departamento_id))
          const pres = await almacenConstruccionOffline.obtenerPresupuestos(pid)
          setPresupuestos(pres)
          setVersionPresupuesto(pres.length > 0 ? Math.max(...pres.map((x) => x.version)) + 1 : 1)
          const rengs = await almacenConstruccionOffline.obtenerRenglones(pid)
          setRenglonesExistentes(rengs)
          setRenglones(rengs.map((r) => ({
            id: r.id,
            ordenCronologico: r.orden_cronologico,
            faseConstructiva: r.fase_constructiva,
            nombre: r.nombre,
            unidadMedida: r.unidad_medida,
            cantidadPresupuestada: r.cantidad_presupuestada,
            cuadrillasAsignadas: r.cuadrillas_asignadas,
            rendimientoMoDiario: r.rendimiento_mo_diario,
            materiales: [],
            manoObra: [],
            equipo: [],
          })))
        }
      }

      const ins = await almacenConstruccionOffline.obtenerInsumos()
      setInsumos(ins)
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
  // Manejo de formulario de renglón
  // =========================================================================

  const actualizarCampoRenglon = <K extends keyof RenglonForm>(
    key: K,
    value: RenglonForm[K],
  ) => {
    setRenglonForm((prev) => ({ ...prev, [key]: value }))
    setErrores((prev) => ({ ...prev, [key]: undefined }))
  }

  const agregarMaterial = () => {
    setRenglonForm((prev) => ({
      ...prev,
      materiales: [
        ...prev.materiales,
        { insumoId: '', insumoNombre: '', cantidadUnitaria: 0, porcentajeDesperdicio: 0 },
      ],
    }))
  }

  const quitarMaterial = (idx: number) => {
    setRenglonForm((prev) => ({
      ...prev,
      materiales: prev.materiales.filter((_, i) => i !== idx),
    }))
  }

  const actualizarMaterial = (idx: number, key: keyof MaterialLinea, value: string | number) => {
    setRenglonForm((prev) => ({
      ...prev,
      materiales: prev.materiales.map((m, i) =>
        i === idx ? { ...m, [key]: value as any } : m,
      ),
    }))
    const ins = insumosMap.get(value as string)
    if (key === 'insumoId' && ins) {
      setRenglonForm((prev) => ({
        ...prev,
        materiales: prev.materiales.map((m, i) =>
          i === idx ? { ...m, insumoNombre: ins.nombre } : m,
        ),
      }))
    }
  }

  const agregarManoObra = () => {
    setRenglonForm((prev) => ({
      ...prev,
      manoObra: [...prev.manoObra, { insumoId: '', insumoNombre: '', cantidadUnitaria: 0 }],
    }))
  }

  const quitarManoObra = (idx: number) => {
    setRenglonForm((prev) => ({
      ...prev,
      manoObra: prev.manoObra.filter((_, i) => i !== idx),
    }))
  }

  const actualizarManoObra = (idx: number, key: keyof ManoObraLinea, value: string | number) => {
    setRenglonForm((prev) => ({
      ...prev,
      manoObra: prev.manoObra.map((m, i) =>
        i === idx ? { ...m, [key]: value as any } : m,
      ),
    }))
    const ins = insumosMap.get(value as string)
    if (key === 'insumoId' && ins) {
      setRenglonForm((prev) => ({
        ...prev,
        manoObra: prev.manoObra.map((m, i) =>
          i === idx ? { ...m, insumoNombre: ins.nombre } : m,
        ),
      }))
    }
  }

  const agregarEquipo = () => {
    setRenglonForm((prev) => ({
      ...prev,
      equipo: [...prev.equipo, { insumoId: '', insumoNombre: '', cantidadUnitaria: 0 }],
    }))
  }

  const quitarEquipo = (idx: number) => {
    setRenglonForm((prev) => ({
      ...prev,
      equipo: prev.equipo.filter((_, i) => i !== idx),
    }))
  }

  const actualizarEquipo = (idx: number, key: keyof EquipoLinea, value: string | number) => {
    setRenglonForm((prev) => ({
      ...prev,
      equipo: prev.equipo.map((m, i) =>
        i === idx ? { ...m, [key]: value as any } : m,
      ),
    }))
    const ins = insumosMap.get(value as string)
    if (key === 'insumoId' && ins) {
      setRenglonForm((prev) => ({
        ...prev,
        equipo: prev.equipo.map((m, i) =>
          i === idx ? { ...m, insumoNombre: ins.nombre } : m,
        ),
      }))
    }
  }

  // =========================================================================
  // Validación y cálculo
  // =========================================================================

  const validarRenglon = (r: RenglonForm): FormErrors => {
    const e: FormErrors = {}
    if (!r.nombre.trim()) e.nombre = 'El nombre es obligatorio.'
    if (!r.unidadMedida.trim()) e.unidadMedida = 'La unidad de medida es obligatoria.'
    if (!r.cantidadPresupuestada || r.cantidadPresupuestada <= 0) e.cantidad = 'La cantidad debe ser mayor a 0.'
    if (!r.cuadrillasAsignadas || r.cuadrillasAsignadas < 1) e.cuadrillas = 'Debe asignar al menos 1 cuadrilla.'
    if (!r.rendimientoMoDiario || r.rendimientoMoDiario <= 0) e.rendimiento = 'El rendimiento diario debe ser mayor a 0.'
    return e
  }

  const agregarRenglon = () => {
    const errs = validarRenglon(renglonForm)
    if (Object.keys(errs).length > 0) {
      setErrores(errs)
      return
    }

    const nuevo: RenglonForm = {
      ...renglonForm,
      id: `reng-${Date.now()}`,
      ordenCronologico: renglones.length + 1,
    }

    setRenglones((prev) => [...prev, nuevo])
    setRenglonForm({
      id: `reng-${Date.now()}`,
      ordenCronologico: renglones.length + 2,
      faseConstructiva: renglonForm.faseConstructiva,
      nombre: '',
      unidadMedida: '',
      cantidadPresupuestada: 0,
      cuadrillasAsignadas: renglonForm.cuadrillasAsignadas,
      rendimientoMoDiario: renglonForm.rendimientoMoDiario,
      materiales: [],
      manoObra: [],
      equipo: [],
    })
    setErrores({})
  }

  const editarRenglon = (r: RenglonForm) => {
    setRenglonForm(r)
    setRenglones((prev) => prev.filter((x) => x.id !== r.id))
  }

  const eliminarRenglon = (id: string) => {
    setRenglones((prev) => prev.filter((x) => x.id !== id))
    setResultadoCalculo(null)
  }

  const calcularPresupuesto = useCallback(() => {
    if (!proyecto || !departamento || renglones.length === 0) return

    const input: APUCalculationInput = {
      proyecto,
      departamento: {
        id: departamento.name,
        codigo: '',
        nombre: departamento.name,
        region: '',
        factor_materiales: departamento.factor,
        factor_mano_obra: departamento.factor,
        factor_transporte: 1,
      },
      insumos,
      renglones: renglones.map((r) => ({
        proyecto_renglon_id: r.id,
        orden_cronologico: r.ordenCronologico,
        fase_constructiva: r.faseConstructiva,
        nombre: r.nombre,
        unidad_medida: r.unidadMedida,
        cantidad_presupuestada: r.cantidadPresupuestada,
        cuadrillas_asignadas: r.cuadrillasAsignadas,
        rendimiento_mo_diario: r.rendimientoMoDiario,
        materiales: r.materiales.map((m) => ({
          insumo_id: m.insumoId,
          cantidad_unitaria: m.cantidadUnitaria,
          porcentaje_desperdicio: m.porcentajeDesperdicio,
        })),
        mano_obra: r.manoObra.map((mo) => ({
          insumo_id: mo.insumoId,
          cantidad_unitaria: mo.cantidadUnitaria,
        })),
        equipo: r.equipo.map((eq) => ({
          insumo_id: eq.insumoId,
          cantidad_unitaria: eq.cantidadUnitaria,
        })),
      })),
      porcentajes,
    }

    try {
      const resultado = calcularPresupuestoAPU(input)
      setResultadoCalculo(resultado)
    } catch {
      // Error en cálculo
    }
  }, [proyecto, departamento, insumos, renglones, porcentajes])

  useEffect(() => {
    calcularPresupuesto()
  }, [calcularPresupuesto])

  // =========================================================================
  // Guardado
  // =========================================================================

  const handleGuardarPresupuesto = async () => {
    if (!proyecto || !resultadoCalculo) return
    setGuardando(true)
    try {
      const now = new Date().toISOString()

      const presupuesto: Presupuesto = {
        id: `pres-${Date.now()}`,
        proyecto_id: proyecto.id,
        version: versionPresupuesto,
        estado: 'EN_EDICION',
        costo_directo_total: resultadoCalculo.costo_directo_total,
        monto_indirectos: resultadoCalculo.monto_indirectos,
        monto_utilidad: resultadoCalculo.monto_utilidad,
        monto_imprevistos: resultadoCalculo.monto_imprevistos,
        monto_impuestos: resultadoCalculo.monto_impuestos,
        precio_venta_total: resultadoCalculo.precio_venta_total,
        duracion_total_dias_habiles: resultadoCalculo.duracion_total_dias_habiles,
        created_at: now,
        updated_at: now,
      }

      await almacenConstruccionOffline.guardarPresupuesto(presupuesto)

      const renglonesGuardar: ProyectoRenglon[] = renglones.map((r, idx) => {
        const resRenglon = resultadoCalculo.renglones[idx]
        return {
          id: r.id,
          presupuesto_id: presupuesto.id,
          proyecto_id: proyecto.id,
          orden_cronologico: r.ordenCronologico,
          fase_constructiva: r.faseConstructiva,
          nombre: r.nombre,
          unidad_medida: r.unidadMedida,
          cantidad_presupuestada: r.cantidadPresupuestada,
          cuadrillas_asignadas: r.cuadrillasAsignadas,
          rendimiento_mo_diario: r.rendimientoMoDiario,
          dias_estimados: resRenglon?.dias_estimados ?? 0,
          pu_materiales: resRenglon?.pu_materiales ?? 0,
          pu_mano_obra: resRenglon?.pu_mano_obra ?? 0,
          pu_equipo: resRenglon?.pu_equipo ?? 0,
          precio_unitario_directo: resRenglon?.precio_unitario_directo ?? 0,
          precio_unitario_venta: resRenglon?.precio_unitario_venta ?? 0,
          subtotal_directo: resRenglon?.subtotal_directo ?? 0,
          subtotal_venta: resRenglon?.subtotal_venta ?? 0,
          estado_ejecucion: 'PENDIENTE',
          porcentaje_avance_fisico: 0,
          es_renglon_extra: false,
          created_at: now,
          updated_at: now,
        }
      })

      await almacenConstruccionOffline.guardarRenglones(renglonesGuardar)

      const materialesGuardar: ProyectoRenglonMaterial[] = []
      resultadoCalculo!.renglones.forEach((resRenglon, idx) => {
        const renglonForm = renglones[idx]
        resRenglon.materiales.forEach((mat, mIdx) => {
          const linea = renglonForm.materiales[mIdx]
          materialesGuardar.push({
            id: `mat-${presupuesto.id}-${idx}-${mIdx}`,
            proyecto_renglon_id: resRenglon.proyecto_renglon_id,
            insumo_id: mat.insumo_id,
            cantidad_teorica: mat.cantidad_teorica,
            porcentaje_desperdicio: mat.porcentaje_desperdicio,
            cantidad_total_requerida: mat.cantidad_total_requerida,
            cantidad_comprada: 0,
            cantidad_despachada_obra: 0,
            precio_unitario_presupuestado: mat.precio_unitario_presupuestado,
            created_at: now,
            updated_at: now,
          })
        })
      })

      await almacenConstruccionOffline.guardarMaterialesRenglon(materialesGuardar)

      setRenglonesExistentes(renglonesGuardar)
      setGuardando(false)

      navigate(`/projects/${proyecto.id}`)
    } catch {
      setGuardando(false)
    }
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================

  const insumosPorTipo = (tipo: Insumo['tipo']) =>
    insumos.filter((i) => i.tipo === tipo)

  const opcionesInsumo = (tipo: Insumo['tipo']) =>
    insumosPorTipo(tipo).map((i) => ({
      value: i.id,
      label: `${i.codigo} - ${i.nombre} (${i.unidad_medida})`,
      precio: i.precio_base_gtq,
    }))

  const totalRenglones = renglones.reduce(
    (sum, r) => sum + r.cantidadPresupuestada * (r.cuadrillasAsignadas || 1),
    0,
  )

  if (cargando) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-slate-500 font-medium">Cargando presupuesto APU…</p>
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
            <h1 className="text-lg font-bold text-slate-900">Presupuesto APU</h1>
            <p className="text-xs text-slate-500">
              Análisis de precios unitarios · {proyecto.codigo_proyecto}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={proyecto.departamento_id}
            onChange={(e) => {
              const depto = resolveDepartment(e.target.value)
              setDepartamento(depto)
              calcularPresupuesto()
            }}
            className="rounded-lg border border-slate-300 bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} (factor {d.factor.toFixed(2)})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGuardarPresupuesto}
            disabled={guardando || renglones.length === 0}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              guardando || renglones.length === 0
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]'
            }`}
          >
            {guardando ? 'Guardando…' : 'Guardar presupuesto'}
          </button>
        </div>
      </div>

      {/* Métricas de resultado */}
      {resultadoCalculo && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <CompactMetric
            label="Costo directo total"
            value={formatCurrency(resultadoCalculo.costo_directo_total)}
            trendColor="neutral"
            icon="💰"
          />
          <CompactMetric
            label="Indirectos"
            value={formatCurrency(resultadoCalculo.monto_indirectos)}
            trendColor="neutral"
            icon="🏢"
          />
          <CompactMetric
            label="Utilidad + Imprevistos"
            value={formatCurrency(resultadoCalculo.monto_utilidad + resultadoCalculo.monto_imprevistos)}
            trendColor="neutral"
            icon="📈"
          />
          <CompactMetric
            label="Precio venta total (GTQ)"
            value={formatCurrency(resultadoCalculo.precio_venta_total)}
            trendColor="success"
            icon="Q"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel izquierdo: formulario de renglón */}
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Nuevo renglón</h2>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Fase constructiva
                </label>
                <input
                  type="text"
                  className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                  value={renglonForm.faseConstructiva}
                  onChange={(e) => actualizarCampoRenglon('faseConstructiva', e.target.value)}
                  placeholder="Ej. Cimentación"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                  Nombre / Descripción
                </label>
                <input
                  type="text"
                  className={`block w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                    errores.nombre ? 'border-rose-500' : 'border-slate-300'
                  } focus:ring-2 focus:ring-teal-500 outline-none`}
                  value={renglonForm.nombre}
                  onChange={(e) => actualizarCampoRenglon('nombre', e.target.value)}
                  placeholder="Excavación manual a zapata"
                />
                {errores.nombre && <p className="mt-1 text-[11px] text-rose-600">{errores.nombre}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Unidad de medida
                  </label>
                  <input
                    type="text"
                    className={`block w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                      errores.unidadMedida ? 'border-rose-500' : 'border-slate-300'
                    } focus:ring-2 focus:ring-teal-500 outline-none`}
                    value={renglonForm.unidadMedida}
                    onChange={(e) => actualizarCampoRenglon('unidadMedida', e.target.value)}
                    placeholder="m³"
                  />
                  {errores.unidadMedida && (
                    <p className="mt-1 text-[11px] text-rose-600">{errores.unidadMedida}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                    value={renglonForm.cantidadPresupuestada}
                    onChange={(e) =>
                      actualizarCampoRenglon('cantidadPresupuestada', Number(e.target.value) || 0)
                    }
                  />
                  {errores.cantidad && <p className="mt-1 text-[11px] text-rose-600">{errores.cantidad}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Cuadrillas
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                    value={renglonForm.cuadrillasAsignadas}
                    onChange={(e) =>
                      actualizarCampoRenglon('cuadrillasAsignadas', Number(e.target.value) || 1)
                    }
                  />
                  {errores.cuadrillas && (
                    <p className="mt-1 text-[11px] text-rose-600">{errores.cuadrillas}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-500 mb-1">
                    Rendimiento MO diario
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="block w-full rounded-lg border px-2.5 py-1.5 text-sm border-slate-300 focus:ring-2 focus:ring-teal-500 outline-none"
                    value={renglonForm.rendimientoMoDiario}
                    onChange={(e) =>
                      actualizarCampoRenglon('rendimientoMoDiario', Number(e.target.value) || 8)
                    }
                  />
                  {errores.rendimiento && (
                    <p className="mt-1 text-[11px] text-rose-600">{errores.rendimiento}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={agregarRenglon}
                disabled={Object.keys(errores).length > 0}
                className="w-full rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                Agregar renglón
              </button>
            </div>
          </div>
        </div>

        {/* Panel central: lista de renglones con detalle */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">Renglones del presupuesto</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {renglones.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  <p className="text-sm">No hay renglones agregados.</p>
                </div>
              ) : (
                renglones.map((r) => (
                  <div
                    key={r.id}
                    className="px-4 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-50"
                    onClick={() => editarRenglon(r)}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase font-semibold text-slate-500">
                            #{r.ordenCronologico}
                          </span>
                          <span className="text-[10px] font-semibold text-teal-900">
                            {r.faseConstructiva}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                          {r.nombre}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          {r.unidadMedida} · {formatNumber(r.cantidadPresupuestada, 4)} units ·
                          {r.cuadrillasAsignadas} cuadrilla(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(ev) => { ev.stopPropagation(); editarRenglon(r) }}
                          className="min-h-[32px] rounded border border-slate-300 bg-[var(--color-bg-elevated)] px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={(ev) => { ev.stopPropagation(); eliminarRenglon(r.id) }}
                          className="min-h-[32px] rounded border border-rose-200 bg-rose-50 px-2 text-[10px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            {renglones.length > 0 && (
              <div className="border-t border-slate-100 px-4 py-3 bg-slate-50">
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>Total renglones</span>
                  <span>{renglones.length}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Panel derecho: detalle de materiales/mano de obra/equipo del renglón en edición */}
      {renglonForm.nombre && (
        <div className="rounded-xl border border-slate-200 bg-[var(--color-bg-elevated)] p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Detalle: {renglonForm.nombre}
          </h2>

          <div className="space-y-4">
            {/* Materiales */}
            <div>
              <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
                Materiales
              </h3>
              <div className="space-y-2">
                {renglonForm.materiales.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">Sin materiales asignados.</p>
                ) : (
                  renglonForm.materiales.map((m, idx) => {
                    const ins = insumosMap.get(m.insumoId)
                    const puAjustado = ins && departamento
                      ? round4(calcularPrecioUnitarioAjustado(ins, { ...departamento, factor: departamento.factor } as any))
                      : 0
                    const cantidadTotal = round4(m.cantidadUnitaria * renglonForm.cantidadPresupuestada * (1 + m.porcentajeDesperdicio / 100))
                    const subtotal = round2(cantidadTotal * puAjustado)
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2 rounded bg-slate-50 border border-slate-100"
                      >
                        <span className="text-[10px] font-semibold text-slate-700 w-20">
                          {ins?.nombre ?? m.insumoNombre}
                        </span>
                        <span className="text-[10px] text-slate-500 w-16">
                          {formatNumber(m.cantidadUnitaria, 4)} / unidad
                        </span>
                        <span className="text-[10px] text-slate-500 w-16">
                          +{m.porcentajeDesperdicio}% desperdicio
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-slate-900 w-20">
                          {formatCurrency(subtotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => quitarMaterial(idx)}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          ✕
                        </button>
                      </div>
                    )
                  })
                )}
                <button
                  type="button"
                  onClick={agregarMaterial}
                  className="w-full py-1.5 rounded border border-dashed border-slate-300 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-teal-700 hover:border-teal-700 transition-colors"
                >
                  + Agregar material
                </button>
              </div>
            </div>

            {/* Mano de obra */}
            <div>
              <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
                Mano de obra
              </h3>
              <div className="space-y-2">
                {renglonForm.manoObra.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">Sin mano de obra asignada.</p>
                ) : (
                  renglonForm.manoObra.map((mo, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded bg-slate-50 border border-slate-100"
                    >
                      <span className="text-[10px] font-semibold text-slate-700 w-20">
                        {insumosMap.get(mo.insumoId)?.nombre ?? mo.insumoNombre}
                      </span>
                      <span className="text-[10px] text-slate-500 w-16">
                        {formatNumber(mo.cantidadUnitaria, 4)} / unidad
                      </span>
                      <button
                        type="button"
                        onClick={() => quitarManoObra(idx)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
                <button
                  type="button"
                  onClick={agregarManoObra}
                  className="w-full py-1.5 rounded border border-dashed border-slate-300 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-teal-700 hover:border-teal-700 transition-colors"
                >
                  + Agregar mano de obra
                </button>
              </div>
            </div>

            {/* Equipo */}
            <div>
              <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
                Equipo / Herramienta
              </h3>
              <div className="space-y-2">
                {renglonForm.equipo.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">Sin equipo asignado.</p>
                ) : (
                  renglonForm.equipo.map((eq, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded bg-slate-50 border border-slate-100"
                    >
                      <span className="text-[10px] font-semibold text-slate-700 w-20">
                        {insumosMap.get(eq.insumoId)?.nombre ?? eq.insumoNombre}
                      </span>
                      <span className="text-[10px] text-slate-500 w-16">
                        {formatNumber(eq.cantidadUnitaria, 4)} / unidad
                      </span>
                      <button
                        type="button"
                        onClick={() => quitarEquipo(idx)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
                <button
                  type="button"
                  onClick={agregarEquipo}
                  className="w-full py-1.5 rounded border border-dashed border-slate-300 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-teal-700 hover:border-teal-700 transition-colors"
                >
                  + Agregar equipo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Selectores de insumos rápidos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-[var(--color-bg-elevated)] p-3">
          <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
            Materiales disponibles
          </h3>
          <div className="space-y-1">
            {opcionesInsumo('MATERIAL').map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() =>
                  actualizarMaterial(
                    renglonForm.materiales.length,
                    'insumoId',
                    o.value,
                  )
                }
                className="w-full text-left px-2 py-1.5 rounded border border-slate-200 bg-[var(--color-bg-elevated)] text-[11px] text-left text-slate-700 hover:bg-teal-50 hover:text-teal-900 transition-colors"
              >
                {o.label} · {formatCurrency(o.precio)}
              </button>
            ))}
            {opcionesInsumo('MATERIAL').length === 0 && (
              <p className="text-[11px] text-slate-400 italic">Sin insumos de material.</p>
            )}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[var(--color-bg-elevated)] p-3">
          <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
            Mano de obra disponible
          </h3>
          <div className="space-y-1">
            {opcionesInsumo('MANO_OBRA').map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() =>
                  actualizarManoObra(
                    renglonForm.manoObra.length,
                    'insumoId',
                    o.value,
                  )
                }
                className="w-full text-left px-2 py-1.5 rounded border border-slate-200 bg-[var(--color-bg-elevated)] text-[11px] text-left text-slate-700 hover:bg-teal-50 hover:text-teal-900 transition-colors"
              >
                {o.label} · {formatCurrency(o.precio)}
              </button>
            ))}
            {opcionesInsumo('MANO_OBRA').length === 0 && (
              <p className="text-[11px] text-slate-400 italic">Sin insumos de mano de obra.</p>
            )}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[var(--color-bg-elevated)] p-3">
          <h3 className="text-[11px] uppercase font-semibold text-slate-500 mb-2">
            Equipo disponible
          </h3>
          <div className="space-y-1">
            {opcionesInsumo('EQUIPO_HERRAMIENTA').map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() =>
                  actualizarEquipo(
                    renglonForm.equipo.length,
                    'insumoId',
                    o.value,
                  )
                }
                className="w-full text-left px-2 py-1.5 rounded border border-slate-200 bg-[var(--color-bg-elevated)] text-[11px] text-left text-slate-700 hover:bg-teal-50 hover:text-teal-900 transition-colors"
              >
                {o.label} · {formatCurrency(o.precio)}
              </button>
            ))}
            {opcionesInsumo('EQUIPO_HERRAMIENTA').length === 0 && (
              <p className="text-[11px] text-slate-400 italic">Sin insumos de equipo.</p>
            )}
          </div>
        </div>
      </div>

      <div className="text-[11px] text-slate-400 text-right mt-2">
        {currentPeriodLabel()} · GTQ · {formatRelative(new Date().toISOString())}
      </div>
    </div>
  )
}
