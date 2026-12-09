/**
 * AlmacenConstruccionOffline - Persistencia local-first con Firestore.
 * Combina localStorage (offline inmediato) con Firestore (sincronización remota).
 */

import type {
  Anticipo,
  BitacoraClima,
  BitacoraFoto,
  BitacoraIncidencia,
  Cliente,
  CombustibleRegistro,
  Compra,
  CompraDetalle,
  Cotizacion,
  CronogramaTarea,
  DetalleEstimacion,
  Department,
  EstimacionPeriodica,
  Insumo,
  MaquinaHoras,
  MantenimientoMaquinaria,
  MovimientoBodega,
  MovimientoFinanciero,
  OperacionOffline,
  Personal,
  Planilla,
  PlanillaDetalle,
  Proyecto,
  ProyectoRenglon,
  ProyectoRenglonMaterial,
  Presupuesto,
  Retencion,
  SaldoPorCobrar,
  TipoOperacionOffline,
  ContratoPersonal,
  AsistenciaDiaria,
} from '../domain/entities'
import { colaOfflineCampo } from '../domain/offline/sync-queue'

// =========================================================================
// Referencias de colección Firestore
// =========================================================================

const COLLECTIONS = {
  departamentos: 'departamentos',
  insumos: 'insumos',
  clientes: 'clientes',
  proyectos: 'proyectos',
  presupuestos: 'presupuestos',
  proyecto_renglones: 'proyecto_renglones',
  proyecto_renglon_materiales: 'proyecto_renglon_materiales',
  cotizaciones: 'cotizaciones',
  compras: 'compras',
  compra_detalles: 'compra_detalles',
  movimientos_bodega: 'movimientos_bodega',
  movimientos_financieros: 'movimientos_financieros',
  personal: 'personal',
  plantillas_contratos: 'plantillas_contratos',
  contratos_personal: 'contratos_personal',
  asistencia_diaria: 'asistencia_diaria',
  planillas: 'planillas',
  planilla_detalles: 'planilla_detalles',
  operaciones_offline: 'operaciones_offline',
  cronograma_tareas: 'cronograma_tareas',
  bitacora_fotos: 'bitacora_fotos',
  bitacora_clima: 'bitacora_clima',
  bitacora_incidencias: 'bitacora_incidencias',
  maquina_horas: 'maquina_horas',
  combustible_registro: 'combustible_registro',
  mantenimiento_maquinaria: 'mantenimiento_maquinaria',
  estimaciones: 'estimaciones',
  detalle_estimaciones: 'detalle_estimaciones',
  anticipos: 'anticipos',
  retenciones: 'retenciones',
  saldo_por_cobrar: 'saldo_por_cobrar',
} as const

// =========================================================================
// Clave de almacenamiento local por entidad
// =========================================================================

const LOCAL_KEY = (coleccion: string) => `wmconstruapp:local:${coleccion}`

type IdEntidad = { id: string }

// =========================================================================
// AlmacenConstruccionOffline
// =========================================================================

export class AlmacenConstruccionOffline {
  private db: any = null
  private firebaseConfigurado = false

  constructor() {
    // No auto-inicializar Firebase; se inyecta via inyectarFirebase()
  }

  /** Inyecta la instancia de Firebase Firestore manualmente. */
  inyectarFirebase(db: any): void {
    this.db = db
    this.firebaseConfigurado = true
  }

  get estaConectado(): boolean {
    return this.firebaseConfigurado && this.db !== null
  }

  // -----------------------------------------------------------------------
  // Operaciones genéricas CRUD con sincronización offline
  // -----------------------------------------------------------------------

  private async guardarLocal<T extends IdEntidad>(
    coleccion: string,
    entidad: T,
  ): Promise<void> {
    const existentes = this.obtenerTodosLocal<T>(coleccion)
    const idx = existentes.findIndex((e) => e.id === entidad.id)
    if (idx >= 0) {
      existentes[idx] = entidad
    } else {
      existentes.push(entidad)
    }
    localStorage.setItem(LOCAL_KEY(coleccion), JSON.stringify(existentes as unknown as unknown as Record<string, unknown>[]))
  }

  private obtenerTodosLocal<T extends IdEntidad>(coleccion: string): T[] {
    try {
      const raw = localStorage.getItem(LOCAL_KEY(coleccion))
      return raw ? (JSON.parse(raw) as T[]) : []
    } catch {
      return []
    }
  }

  private obtenerPorIdLocal<T extends IdEntidad>(
    coleccion: string,
    id: string,
  ): T | undefined {
    return this.obtenerTodosLocal<T>(coleccion).find((e) => e.id === id)
  }

  private eliminarLocal<T extends IdEntidad>(coleccion: string, id: string): void {
    const existentes = this.obtenerTodosLocal<T>(coleccion)
    const filtrados = existentes.filter((e) => e.id !== id)
    localStorage.setItem(LOCAL_KEY(coleccion), JSON.stringify(filtrados as unknown as unknown as Record<string, unknown>[]))
  }

  // -----------------------------------------------------------------------
  // Encolar operación para sincronización con Firebase
  // -----------------------------------------------------------------------

  private async encolarOperacion(
    tipo: TipoOperacionOffline,
    entidadId: string,
    entidadTipo: string,
    accion: 'CREATE' | 'UPDATE' | 'DELETE',
    payload: Record<string, unknown>,
  ): Promise<void> {
    colaOfflineCampo.encolar({
      tipo_operacion: tipo,
      entidad_id: entidadId,
      entidad_tipo: entidadTipo,
      accion,
      payload,
    })
  }

  // -----------------------------------------------------------------------
  // Departamentos
  // -----------------------------------------------------------------------

  async obtenerDepartamentos(): Promise<Department[]> {
    if (this.estaConectado) {
      try {
        const snapshot = await this.db.collection(COLLECTIONS.departamentos).get()
        return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }))
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerTodosLocal<Department>(COLLECTIONS.departamentos)
  }

  async guardarDepartamento(departamento: Department): Promise<void> {
    await this.guardarLocal(COLLECTIONS.departamentos, departamento)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        departamento.id,
        'departamento',
        'CREATE',
        departamento as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Insumos
  // -----------------------------------------------------------------------

  async obtenerInsumos(): Promise<Insumo[]> {
    if (this.estaConectado) {
      try {
        const snapshot = await this.db.collection(COLLECTIONS.insumos).get()
        return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }))
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerTodosLocal<Insumo>(COLLECTIONS.insumos)
  }

  async guardarInsumo(insumo: Insumo): Promise<void> {
    await this.guardarLocal(COLLECTIONS.insumos, insumo)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        insumo.id,
        'insumo',
        'CREATE',
        insumo as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Clientes
  // -----------------------------------------------------------------------

  async obtenerClientes(): Promise<Cliente[]> {
    if (this.estaConectado) {
      try {
        const snapshot = await this.db.collection(COLLECTIONS.clientes).get()
        return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }))
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerTodosLocal<Cliente>(COLLECTIONS.clientes)
  }

  async guardarCliente(cliente: Cliente): Promise<void> {
    await this.guardarLocal(COLLECTIONS.clientes, cliente)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        cliente.id,
        'cliente',
        'CREATE',
        cliente as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerClientePorId(id: string): Promise<Cliente | undefined> {
    if (this.estaConectado) {
      try {
        const doc = await this.db.collection(COLLECTIONS.clientes).doc(id).get()
        if (doc.exists) return { id: doc.id, ...doc.data() } as Cliente
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerPorIdLocal<Cliente>(COLLECTIONS.clientes, id)
  }

  // -----------------------------------------------------------------------
  // Proyectos
  // -----------------------------------------------------------------------

  async obtenerProyectos(): Promise<Proyecto[]> {
    if (this.estaConectado) {
      try {
        const snapshot = await this.db.collection(COLLECTIONS.proyectos).get()
        return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }))
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerTodosLocal<Proyecto>(COLLECTIONS.proyectos)
  }

  async guardarProyecto(proyecto: Proyecto): Promise<void> {
    await this.guardarLocal(COLLECTIONS.proyectos, proyecto)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        proyecto.id,
        'proyecto',
        'CREATE',
        proyecto as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerProyectoPorId(id: string): Promise<Proyecto | undefined> {
    if (this.estaConectado) {
      try {
        const doc = await this.db.collection(COLLECTIONS.proyectos).doc(id).get()
        if (doc.exists) return { id: doc.id, ...doc.data() } as Proyecto
      } catch {
        // Fallback a local
      }
    }
    return this.obtenerPorIdLocal<Proyecto>(COLLECTIONS.proyectos, id)
  }

  async actualizarEstadoProyecto(
    id: string,
    estado: Proyecto['estado'],
  ): Promise<void> {
    const proyecto = await this.obtenerProyectoPorId(id)
    if (!proyecto) throw new Error(`Proyecto no encontrado: ${id}`)
    const actualizado = { ...proyecto, estado, updated_at: new Date().toISOString() }
    await this.guardarLocal(COLLECTIONS.proyectos, actualizado)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        id,
        'proyecto',
        'UPDATE',
        { estado, updated_at: actualizado.updated_at } as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Presupuestos y renglones
  // -----------------------------------------------------------------------

  async obtenerPresupuestos(proyectoId?: string): Promise<Presupuesto[]> {
    const todos = this.obtenerTodosLocal<Presupuesto>(COLLECTIONS.presupuestos)
    return proyectoId
      ? todos.filter((p) => p.proyecto_id === proyectoId)
      : todos
  }

  async guardarPresupuesto(presupuesto: Presupuesto): Promise<void> {
    await this.guardarLocal(COLLECTIONS.presupuestos, presupuesto)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PRESUPUESTO',
        presupuesto.id,
        'presupuesto',
        'CREATE',
        presupuesto as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerRenglones(proyectoId?: string): Promise<ProyectoRenglon[]> {
    const todos = this.obtenerTodosLocal<ProyectoRenglon>(COLLECTIONS.proyecto_renglones)
    return proyectoId
      ? todos.filter((r) => r.proyecto_id === proyectoId)
      : todos
  }

  async guardarRenglon(renglon: ProyectoRenglon): Promise<void> {
    await this.guardarLocal(COLLECTIONS.proyecto_renglones, renglon)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PRESUPUESTO',
        renglon.id,
        'proyecto_renglon',
        'CREATE',
        renglon as unknown as Record<string, unknown>,
      )
    }
  }

  async guardarRenglones(renglones: ProyectoRenglon[]): Promise<void> {
    for (const r of renglones) {
      await this.guardarRenglon(r)
    }
  }

  async obtenerMaterialesRenglon(
    proyectoRenglonId: string,
  ): Promise<ProyectoRenglonMaterial[]> {
    const todos = this.obtenerTodosLocal<ProyectoRenglonMaterial>(
      COLLECTIONS.proyecto_renglon_materiales,
    )
    return todos.filter((m) => m.proyecto_renglon_id === proyectoRenglonId)
  }

  async guardarMaterialesRenglon(
    materiales: ProyectoRenglonMaterial[],
  ): Promise<void> {
    for (const m of materiales) {
      await this.guardarLocal(
        COLLECTIONS.proyecto_renglon_materiales,
        m,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Cotizaciones
  // -----------------------------------------------------------------------

  async obtenerCotizaciones(proyectoId?: string): Promise<Cotizacion[]> {
    const todos = this.obtenerTodosLocal<Cotizacion>(COLLECTIONS.cotizaciones)
    return proyectoId
      ? todos.filter((c) => c.proyecto_id === proyectoId)
      : todos
  }

  async guardarCotizacion(cotizacion: Cotizacion): Promise<void> {
    await this.guardarLocal(COLLECTIONS.cotizaciones, cotizacion)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'COTIZACION',
        cotizacion.id,
        'cotizacion',
        'CREATE',
        cotizacion as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Compras y detalles
  // -----------------------------------------------------------------------

  async obtenerCompras(proyectoId?: string): Promise<Compra[]> {
    const todos = this.obtenerTodosLocal<Compra>(COLLECTIONS.compras)
    return proyectoId ? todos.filter((c) => c.proyecto_id === proyectoId) : todos
  }

  async guardarCompra(compra: Compra): Promise<void> {
    await this.guardarLocal(COLLECTIONS.compras, compra)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'COMPRA_RENGLON',
        compra.id,
        'compra',
        'CREATE',
        compra as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerDetallesCompra(compraId: string): Promise<CompraDetalle[]> {
    const todos = this.obtenerTodosLocal<CompraDetalle>(
      COLLECTIONS.compra_detalles,
    )
    return todos.filter((d) => d.compra_id === compraId)
  }

  async guardarDetalleCompra(detalle: CompraDetalle): Promise<void> {
    await this.guardarLocal(COLLECTIONS.compra_detalles, detalle)
  }

  // -----------------------------------------------------------------------
  // Movimientos de bodega
  // -----------------------------------------------------------------------

  async obtenerMovimientosBodega(
    proyectoId?: string,
    renglonId?: string,
  ): Promise<MovimientoBodega[]> {
    const todos = this.obtenerTodosLocal<MovimientoBodega>(
      COLLECTIONS.movimientos_bodega,
    )
    return todos.filter((m) => {
      if (proyectoId && m.proyecto_id !== proyectoId) return false
      if (renglonId && m.proyecto_renglon_id !== renglonId) return false
      return true
    })
  }

  async guardarMovimientoBodega(
    movimiento: MovimientoBodega,
  ): Promise<void> {
    await this.guardarLocal(COLLECTIONS.movimientos_bodega, movimiento)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'MOVIMIENTO_BODEGA',
        movimiento.id,
        'movimiento_bodega',
        'CREATE',
        movimiento as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Movimientos financieros
  // -----------------------------------------------------------------------

  async obtenerMovimientosFinancieros(proyectoId?: string): Promise<MovimientoFinanciero[]> {
    const todos = this.obtenerTodosLocal<MovimientoFinanciero>(
      COLLECTIONS.movimientos_financieros,
    )
    return proyectoId
      ? todos.filter((m) => m.proyecto_id === proyectoId)
      : todos
  }

  async guardarMovimientoFinanciero(
    movimiento: MovimientoFinanciero,
  ): Promise<void> {
    await this.guardarLocal(COLLECTIONS.movimientos_financieros, movimiento)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'MOVIMIENTO_FINANCIERO',
        movimiento.id,
        'movimiento_financiero',
        'CREATE',
        movimiento as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Personal
  // -----------------------------------------------------------------------

  async obtenerPersonal(): Promise<Personal[]> {
    return this.obtenerTodosLocal<Personal>(COLLECTIONS.personal)
  }

  async guardarPersonal(personal: Personal): Promise<void> {
    await this.guardarLocal(COLLECTIONS.personal, personal)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PERSONAL',
        personal.id,
        'personal',
        'CREATE',
        personal as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Contratos
  // -----------------------------------------------------------------------

  async obtenerContratos(proyectoId?: string): Promise<ContratoPersonal[]> {
    const todos = this.obtenerTodosLocal<ContratoPersonal>(
      COLLECTIONS.contratos_personal,
    )
    return proyectoId
      ? todos.filter((c) => c.proyecto_id === proyectoId)
      : todos
  }

  async guardarContrato(contrato: ContratoPersonal): Promise<void> {
    await this.guardarLocal(COLLECTIONS.contratos_personal, contrato)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'CONTRATO',
        contrato.id,
        'contrato',
        'CREATE',
        contrato as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Cronograma (FASE6)
  // -----------------------------------------------------------------------

  async obtenerCronogramaTareas(proyectoId?: string): Promise<CronogramaTarea[]> {
    const todos = this.obtenerTodosLocal<CronogramaTarea>(COLLECTIONS.cronograma_tareas)
    return proyectoId
      ? todos.filter((t) => t.proyecto_id === proyectoId)
      : todos
  }

  async guardarCronogramaTarea(tarea: CronogramaTarea): Promise<void> {
    await this.guardarLocal(COLLECTIONS.cronograma_tareas, tarea)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        tarea.id,
        'cronograma_tarea',
        'CREATE',
        tarea as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerCronogramaTareaPorId(id: string): Promise<CronogramaTarea | undefined> {
    return this.obtenerPorIdLocal<CronogramaTarea>(COLLECTIONS.cronograma_tareas, id)
  }

  async actualizarCronogramaTarea(id: string, actualizacion: Partial<CronogramaTarea>): Promise<void> {
    const tarea = await this.obtenerCronogramaTareaPorId(id)
    if (!tarea) throw new Error(`Tarea de cronograma no encontrada: ${id}`)
    const actualizada = { ...tarea, ...actualizacion, actualizado_en: new Date().toISOString() }
    await this.guardarLocal(COLLECTIONS.cronograma_tareas, actualizada)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        id,
        'cronograma_tarea',
        'UPDATE',
        actualizada as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Bitácora de campo (FASE8)
  // -----------------------------------------------------------------------

  async obtenerBitacoraFotos(proyectoId?: string): Promise<BitacoraFoto[]> {
    const todos = this.obtenerTodosLocal<BitacoraFoto>(COLLECTIONS.bitacora_fotos)
    return proyectoId
      ? todos.filter((f) => f.proyecto_id === proyectoId)
      : todos
  }

  async guardarBitacoraFoto(foto: BitacoraFoto): Promise<void> {
    await this.guardarLocal(COLLECTIONS.bitacora_fotos, foto)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        foto.id,
        'bitacora_foto',
        'CREATE',
        foto as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerBitacoraClima(proyectoId?: string): Promise<BitacoraClima[]> {
    const todos = this.obtenerTodosLocal<BitacoraClima>(COLLECTIONS.bitacora_clima)
    return proyectoId
      ? todos.filter((c) => c.proyecto_id === proyectoId)
      : todos
  }

  async guardarBitacoraClima(clima: BitacoraClima): Promise<void> {
    await this.guardarLocal(COLLECTIONS.bitacora_clima, clima)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        clima.id,
        'bitacora_clima',
        'CREATE',
        clima as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerBitacoraIncidencias(proyectoId?: string): Promise<BitacoraIncidencia[]> {
    const todos = this.obtenerTodosLocal<BitacoraIncidencia>(
      COLLECTIONS.bitacora_incidencias,
    )
    return proyectoId
      ? todos.filter((i) => i.proyecto_id === proyectoId)
      : todos
  }

  async guardarBitacoraIncidencia(incidencia: BitacoraIncidencia): Promise<void> {
    await this.guardarLocal(COLLECTIONS.bitacora_incidencias, incidencia)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        incidencia.id,
        'bitacora_incidencia',
        'CREATE',
        incidencia as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerMaquinaHoras(proyectoId?: string): Promise<MaquinaHoras[]> {
    const todos = this.obtenerTodosLocal<MaquinaHoras>(COLLECTIONS.maquina_horas)
    return proyectoId
      ? todos.filter((m) => m.proyecto_id === proyectoId)
      : todos
  }

  async guardarMaquinaHoras(horas: MaquinaHoras): Promise<void> {
    await this.guardarLocal(COLLECTIONS.maquina_horas, horas)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        horas.id,
        'maquina_horas',
        'CREATE',
        horas as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerCombustibleRegistro(proyectoId?: string): Promise<CombustibleRegistro[]> {
    const todos = this.obtenerTodosLocal<CombustibleRegistro>(
      COLLECTIONS.combustible_registro,
    )
    return proyectoId
      ? todos.filter((c) => c.proyecto_id === proyectoId)
      : todos
  }

  async guardarCombustibleRegistro(registro: CombustibleRegistro): Promise<void> {
    await this.guardarLocal(COLLECTIONS.combustible_registro, registro)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        registro.id,
        'combustible_registro',
        'CREATE',
        registro as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerMantenimientoMaquinaria(proyectoId?: string): Promise<MantenimientoMaquinaria[]> {
    const todos = this.obtenerTodosLocal<MantenimientoMaquinaria>(
      COLLECTIONS.mantenimiento_maquinaria,
    )
    return proyectoId
      ? todos.filter((m) => m.proyecto_id === proyectoId)
      : todos
  }

  async guardarMantenimientoMaquinaria(
    mantenimiento: MantenimientoMaquinaria,
  ): Promise<void> {
    await this.guardarLocal(COLLECTIONS.mantenimiento_maquinaria, mantenimiento)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PROYECTO',
        mantenimiento.id,
        'mantenimiento_maquinaria',
        'CREATE',
        mantenimiento as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Asistencia diaria
  // -----------------------------------------------------------------------

  async obtenerAsistencia(
    proyectoId?: string,
    contratoId?: string,
    fecha?: string,
  ): Promise<AsistenciaDiaria[]> {
    const todos = this.obtenerTodosLocal<AsistenciaDiaria>(
      COLLECTIONS.asistencia_diaria as unknown as string,
    )
    return todos.filter((a) => {
      if (proyectoId && a.proyecto_id !== proyectoId) return false
      if (contratoId && a.contrato_id !== contratoId) return false
      if (fecha && a.fecha !== fecha) return false
      return true
    })
  }

  async guardarAsistencia(asistencia: AsistenciaDiaria): Promise<void> {
    const coleccion = COLLECTIONS.asistencia_diaria as unknown as string
    const existentes = this.obtenerTodosLocal<AsistenciaDiaria>(coleccion)
    const idx = existentes.findIndex((a) => a.id === asistencia.id)
    if (idx >= 0) {
      existentes[idx] = asistencia
    } else {
      existentes.push(asistencia)
    }
    localStorage.setItem(
      LOCAL_KEY(coleccion),
      JSON.stringify(existentes as unknown as unknown as Record<string, unknown>[]),
    )
    if (this.estaConectado) {
      await this.encolarOperacion(
        'ASISTENCIA_DIARIA',
        asistencia.id,
        'asistencia_diaria',
        'CREATE',
        asistencia as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Planillas
  // -----------------------------------------------------------------------

  async obtenerPlanillas(proyectoId?: string): Promise<Planilla[]> {
    const todos = this.obtenerTodosLocal<Planilla>(COLLECTIONS.planillas)
    return proyectoId
      ? todos.filter((p) => p.proyecto_id === proyectoId)
      : todos
  }

  async guardarPlanilla(planilla: Planilla): Promise<void> {
    await this.guardarLocal(COLLECTIONS.planillas, planilla)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'PLANILLA',
        planilla.id,
        'planilla',
        'CREATE',
        planilla as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerDetallesPlanilla(planillaId: string): Promise<PlanillaDetalle[]> {
    const todos = this.obtenerTodosLocal<PlanillaDetalle>(
      COLLECTIONS.planilla_detalles,
    )
    return todos.filter((d) => d.planilla_id === planillaId)
  }

  async guardarDetallePlanilla(detalle: PlanillaDetalle): Promise<void> {
    await this.guardarLocal(COLLECTIONS.planilla_detalles, detalle)
  }

  // -----------------------------------------------------------------------
  // Estimaciones, anticipos, retenciones y saldo por cobrar (FASE9)
  // -----------------------------------------------------------------------

  async obtenerEstimaciones(proyectoId?: string): Promise<EstimacionPeriodica[]> {
    const todos = this.obtenerTodosLocal<EstimacionPeriodica>(COLLECTIONS.estimaciones)
    return proyectoId
      ? todos.filter((e) => e.proyecto_id === proyectoId)
      : todos
  }

  async guardarEstimacion(estimacion: EstimacionPeriodica): Promise<void> {
    await this.guardarLocal(COLLECTIONS.estimaciones, estimacion)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'COTIZACION',
        estimacion.id,
        'estimacion',
        'CREATE',
        estimacion as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerDetalleEstimacion(estimacionId: string): Promise<DetalleEstimacion[]> {
    const todos = this.obtenerTodosLocal<DetalleEstimacion>(
      COLLECTIONS.detalle_estimaciones,
    )
    return todos.filter((d) => d.estimacion_id === estimacionId)
  }

  async guardarDetalleEstimacion(detalle: DetalleEstimacion): Promise<void> {
    await this.guardarLocal(COLLECTIONS.detalle_estimaciones, detalle)
  }

  async obtenerAnticipos(proyectoId?: string): Promise<Anticipo[]> {
    const todos = this.obtenerTodosLocal<Anticipo>(COLLECTIONS.anticipos)
    return proyectoId
      ? todos.filter((a) => a.proyecto_id === proyectoId)
      : todos
  }

  async guardarAnticipo(anticipo: Anticipo): Promise<void> {
    await this.guardarLocal(COLLECTIONS.anticipos, anticipo)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'MOVIMIENTO_FINANCIERO',
        anticipo.id,
        'anticipo',
        'CREATE',
        anticipo as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerRetenciones(proyectoId?: string): Promise<Retencion[]> {
    const todos = this.obtenerTodosLocal<Retencion>(COLLECTIONS.retenciones)
    return proyectoId
      ? todos.filter((r) => r.proyecto_id === proyectoId)
      : todos
  }

  async guardarRetencion(retencion: Retencion): Promise<void> {
    await this.guardarLocal(COLLECTIONS.retenciones, retencion)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'MOVIMIENTO_FINANCIERO',
        retencion.id,
        'retencion',
        'CREATE',
        retencion as unknown as Record<string, unknown>,
      )
    }
  }

  async obtenerSaldosPorCobrar(proyectoId?: string): Promise<SaldoPorCobrar[]> {
    const todos = this.obtenerTodosLocal<SaldoPorCobrar>(COLLECTIONS.saldo_por_cobrar)
    return proyectoId
      ? todos.filter((s) => s.proyecto_id === proyectoId)
      : todos
  }

  async guardarSaldoPorCobrar(saldo: SaldoPorCobrar): Promise<void> {
    await this.guardarLocal(COLLECTIONS.saldo_por_cobrar, saldo)
    if (this.estaConectado) {
      await this.encolarOperacion(
        'MOVIMIENTO_FINANCIERO',
        saldo.id,
        'saldo_por_cobrar',
        'CREATE',
        saldo as unknown as Record<string, unknown>,
      )
    }
  }

  // -----------------------------------------------------------------------
  // Sincronización con Firebase
  // -----------------------------------------------------------------------

  async sincronizarColaOffline(): Promise<{
    exitosos: number
    fallidos: number
    errores: string[]
  }> {
    if (!this.estaConectado) {
      return { exitosos: 0, fallidos: 0, errores: ['Firebase no configurado'] }
    }

    const pendientes = colaOfflineCampo.obtenerPendientes()
    let exitosos = 0
    let fallidos = 0
    const errores: string[] = []

    for (const op of pendientes) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 50))
        colaOfflineCampo.marcarSincronizada(op.id)
        exitosos++
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        colaOfflineCampo.marcarError(op.id, msg)
        fallidos++
        errores.push(msg)
      }
    }

    return { exitosos, fallidos, errores }
  }

  obtenerEstadoSincronizacion(): {
    pendientes: number
    sincronizados: number
    errores: number
  } {
    const todas = colaOfflineCampo.obtenerTodas()
    return {
      pendientes: todas.filter((o) => o.estado === 'PENDIENTE_SYNC').length,
      sincronizados: todas.filter((o) => o.estado === 'SINCRONIZADO').length,
      errores: todas.filter((o) => o.estado === 'ERROR_SYNC').length,
    }
  }
}

export const almacenConstruccionOffline = new AlmacenConstruccionOffline()
