/**
 * Cola offline para operaciones de campo.
 * Implementa src/domain/offline/sync-queue.ts de AGENTS.md y docs.
 * Operaciones se encolan con estado PENDIENTE_SYNC y se reintentan al
 * restablecer conexión con Firebase/Firestore.
 */

import type {
  EstadoSincronizacion,
  OperacionOffline,
  TipoOperacionOffline,
} from '../entities'

// =========================================================================
// Operaciones de cola
// =========================================================================

export interface EncolarOperacionInput {
  tipo_operacion: TipoOperacionOffline
  entidad_id: string
  entidad_tipo: string
  accion: 'CREATE' | 'UPDATE' | 'DELETE'
  payload: Record<string, unknown>
}

export interface ResultadoSincronizacion {
  total: number
  exitosos: number
  fallidos: number
  errores: Array<{ operacion_id: string; error: string }>
}

// =========================================================================
// Cola offline (localStorage + reintentos)
// =========================================================================

export class ColaOfflineCampo {
  private readonly key = 'wmconstruapp:offline-sync-queue'
  private readonly maxReintentos = 5
  private readonly intervaloReintentoMs = 30000 // 30 segundos

  private operaciones: OperacionOffline[] = []
  private listeners: Array<(ops: OperacionOffline[]) => void> = []
  private sincronizando = false

  constructor() {
    this.cargarDesdeLocalStorage()
    // Reintento automático cada 30s si hay operaciones pendientes
    setInterval(() => this.procesarCola(), this.intervaloReintentoMs)
  }

  // -----------------------------------------------------------------------
  // Operaciones públicas
  // -----------------------------------------------------------------------

  /** Encola una operación de campo para sincronización diferida. */
  encolar(input: EncolarOperacionInput): OperacionOffline {
    const operacion: OperacionOffline = {
      id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      tipo_operacion: input.tipo_operacion,
      entidad_id: input.entidad_id,
      entidad_tipo: input.entidad_tipo,
      accion: input.accion,
      payload: input.payload,
      estado: 'PENDIENTE_SYNC',
      reintentos: 0,
      creado_en: new Date().toISOString(),
    }

    this.operaciones.push(operacion)
    this.guardarEnLocalStorage()
    this.notificar()
    return operacion
  }

  /** Obtiene todas las operaciones en cola. */
  obtenerTodas(): OperacionOffline[] {
    return [...this.operaciones]
  }

  /** Obtiene operaciones pendientes de sincronización. */
  obtenerPendientes(): OperacionOffline[] {
    return this.operaciones.filter((o) => o.estado === 'PENDIENTE_SYNC')
  }

  /** Obtiene operaciones con error. */
  obtenerConError(): OperacionOffline[] {
    return this.operaciones.filter((o) => o.estado === 'ERROR_SYNC')
  }

  /** Marca una operación como sincronizada. */
  marcarSincronizada(operacionId: string): void {
    const op = this.operaciones.find((o) => o.id === operacionId)
    if (op) {
      op.estado = 'SINCRONIZADO'
      op.sincronizado_en = new Date().toISOString()
      this.guardarEnLocalStorage()
      this.notificar()
    }
  }

  /** Marca una operación con error. */
  marcarError(operacionId: string, error: string): void {
    const op = this.operaciones.find((o) => o.id === operacionId)
    if (op) {
      op.estado = 'ERROR_SYNC'
      op.error_ultimo = error
      op.reintentos += 1
      if (op.reintentos >= this.maxReintentos) {
        // No reintentar más, dejar en error para intervención manual
        op.estado = 'ERROR_SYNC'
      }
      this.guardarEnLocalStorage()
      this.notificar()
    }
  }

  /** Elimina una operación de la cola (después de sincronizar o descartar manualmente). */
  eliminar(operacionId: string): void {
    this.operaciones = this.operaciones.filter((o) => o.id !== operacionId)
    this.guardarEnLocalStorage()
    this.notificar()
  }

  /** Suscribirse a cambios en la cola. */
  suscribir(listener: (ops: OperacionOffline[]) => void): () => void {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  /** Cantidad de operaciones pendientes. */
  get pendientesCount(): number {
    return this.obtenerPendientes().length
  }

  /** Si hay sincronización en curso. */
  get estaSincronizando(): boolean {
    return this.sincronizando
  }

  // -----------------------------------------------------------------------
  // Procesamiento de cola (sincronización con Firebase)
  // -----------------------------------------------------------------------

  /** Procesa todas las operaciones pendientes. */
  async procesarCola(): Promise<ResultadoSincronizacion> {
    if (this.sincronizando) {
      return { total: 0, exitosos: 0, fallidos: 0, errores: [] }
    }

    const pendientes = this.obtenerPendientes()
    if (pendientes.length === 0) {
      return { total: 0, exitosos: 0, fallidos: 0, errores: [] }
    }

    this.sincronizando = true
    let exitosos = 0
    let fallidos = 0
    const errores: Array<{ operacion_id: string; error: string }> = []

    for (const operacion of pendientes) {
      try {
        await this.sincronizarOperacion(operacion)
        this.marcarSincronizada(operacion.id)
        exitosos++
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        this.marcarError(operacion.id, msg)
        fallidos++
        errores.push({ operacion_id: operacion.id, error: msg })
      }
    }

    this.sincronizando = false
    this.notificar()

    return {
      total: pendientes.length,
      exitosos,
      fallidos,
      errores,
    }
  }

  /** Sincroniza una operación individual con Firebase/Firestore.
   * Se implementa aquí el llamado al adaptador de Firebase.
   */
  private async sincronizarOperacion(operacion: OperacionOffline): Promise<void> {
    // Este método es llamado por el adaptador de Firebase (AdaptadorFirebaseConstruccion)
    // que inyecta la lógica de escritura a Firestore.
    // Por ahora lanza error si no hay adaptador configurado, dejando la operación en cola.
    const adaptador = (window as any).__WM_FIREBASE_ADAPTER__
    if (!adaptador || !adaptador.sincronizarOperacionOffline) {
      throw new Error('Adaptador de Firebase no configurado')
    }
    await adaptador.sincronizarOperacionOffline(operacion)
  }

  // -----------------------------------------------------------------------
  // Persistencia local
  // -----------------------------------------------------------------------

  private cargarDesdeLocalStorage(): void {
    try {
      const raw = localStorage.getItem(this.key)
      if (raw) {
        this.operaciones = JSON.parse(raw)
      }
    } catch {
      this.operaciones = []
    }
  }

  private guardarEnLocalStorage(): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.operaciones))
    } catch {
      // Ignorar errores de cuota
    }
  }

  private notificar(): void {
    const ops = this.obtenerTodas()
    for (const listener of this.listeners) {
      try {
        listener(ops)
      } catch {
        // Ignorar errores de listeners
      }
    }
  }
}

// Instancia singleton de la cola offline
export const colaOfflineCampo = new ColaOfflineCampo()
