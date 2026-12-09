/**
 * AdaptadorFirebaseConstruccion - Adaptador de Firebase/Firestore para wmconstruapp.
 * Toda la persistencia remota usa Firestore con reglas de seguridad.
 * Sincronización de operaciones offline (ColaOfflineCampo) a Firestore.
 */

import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  type Firestore,
} from 'firebase/firestore'
import { getDbInstance, isFirebaseConfigured } from '../firebase'
import type { OperacionOffline } from '../domain/entities'

// =========================================================================
// Referencias de colección (deben coincidir con construction-store.ts)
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
} as const

// =========================================================================
// AdaptadorFirebaseConstruccion
// =========================================================================

export class AdaptadorFirebaseConstruccion {
  private db: Firestore | null = null

  constructor() {
    this.intentarConectar()
  }

  private intentarConectar(): void {
    if (isFirebaseConfigured()) {
      this.db = getDbInstance()
    }
  }

  get estaConectado(): boolean {
    return this.db !== null
  }

  inyectarFirestore(db: Firestore): void {
    this.db = db
  }

  private requireDb(): Firestore {
    if (!this.db) throw new Error('Firestore no configurado')
    return this.db
  }

  // -----------------------------------------------------------------------
  // Operaciones de escritura con Firebase
  // -----------------------------------------------------------------------

  async escribirEntidad<T extends { id: string }>(
    coleccion: string,
    entidad: T,
  ): Promise<void> {
    const db = this.requireDb()
    await setDoc(doc(db, coleccion, entidad.id), {
      ...entidad,
      updated_at: new Date().toISOString(),
    })
  }

  async crearEntidad<T extends { id?: string }>(
    coleccion: string,
    entidad: Omit<T, 'id'> & { id?: string },
  ): Promise<string> {
    const db = this.requireDb()
    const id = entidad.id ?? `auto-${Date.now()}`
    const ref = doc(db, coleccion, id)
    await setDoc(ref, {
      ...entidad,
      id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    return id
  }

  async actualizarEntidad<T extends { id: string }>(
    coleccion: string,
    entidad: Partial<T> & { id: string },
  ): Promise<void> {
    const db = this.requireDb()
    const { id, ...datos } = entidad
    await updateDoc(doc(db, coleccion, id), {
      ...datos,
      updated_at: new Date().toISOString(),
    })
  }

  async eliminarEntidad(coleccion: string, id: string): Promise<void> {
    const db = this.requireDb()
    await deleteDoc(doc(db, coleccion, id))
  }

  // -----------------------------------------------------------------------
  // Lectura de colecciones
  // -----------------------------------------------------------------------

  async obtenerColeccion<T extends { id: string }>(
    coleccion: string,
    filtros?: Array<{ campo: string; operador: unknown; valor: unknown }>,
    ordenarPor?: { campo: string; direccion: 'asc' | 'desc' },
  ): Promise<T[]> {
    const db = this.requireDb()
    const constraints: any[] = []
    if (filtros) {
      for (const f of filtros) {
        constraints.push(where(f.campo, f.operador as any, f.valor))
      }
    }
    if (ordenarPor) {
      constraints.push(orderBy(ordenarPor.campo, ordenarPor.direccion))
    }
    const q = query(collection(db, coleccion), ...constraints)
    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as T))
  }

  async obtenerPorId<T extends { id: string }>(
    coleccion: string,
    id: string,
  ): Promise<T | null> {
    const db = this.requireDb()
    const snapshot = await getDocs(
      query(collection(db, coleccion), where('id', '==', id)),
    )
    if (snapshot.empty) return null
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as T
  }

  // -----------------------------------------------------------------------
  // Suscripción en tiempo real (Firestore onSnapshot)
  // -----------------------------------------------------------------------

  suscribirColeccion<T extends { id: string }>(
    coleccion: string,
    callback: (entidades: T[]) => void,
    filtros?: Array<{ campo: string; operador: unknown; valor: unknown }>,
  ): () => void {
    const db = this.requireDb()
    const constraints: any[] = []
    if (filtros) {
      for (const f of filtros) {
        constraints.push(where(f.campo, f.operador as any, f.valor))
      }
    }
    const q = query(collection(db, coleccion), ...constraints)

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const entidades = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as T),
      )
      callback(entidades)
    })

    return unsubscribe
  }

  // -----------------------------------------------------------------------
  // Sincronización de operaciones offline (ColaOfflineCampo -> Firestore)
  // -----------------------------------------------------------------------

  async sincronizarOperacionOffline(
    operacion: OperacionOffline,
  ): Promise<void> {
    const db = this.requireDb()
    const { entidad_tipo, entidad_id, accion, payload } = operacion

    const coleccion = this.obtenerColeccionPorTipo(entidad_tipo)

    switch (accion) {
      case 'CREATE':
        await setDoc(doc(db, coleccion, entidad_id), {
          ...payload,
          id: entidad_id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        break
      case 'UPDATE':
        await updateDoc(doc(db, coleccion, entidad_id), {
          ...payload,
          updated_at: new Date().toISOString(),
        })
        break
      case 'DELETE':
        await deleteDoc(doc(db, coleccion, entidad_id))
        break
    }
  }

  async sincronizarTodasLasOperaciones(
    operaciones: OperacionOffline[],
  ): Promise<{ exitosos: number; fallidos: number; errores: string[] }> {
    let exitosos = 0
    let fallidos = 0
    const errores: string[] = []

    for (const op of operaciones) {
      try {
        await this.sincronizarOperacionOffline(op)
        exitosos++
      } catch (error) {
        fallidos++
        errores.push(error instanceof Error ? error.message : String(error))
      }
    }

    return { exitosos, fallidos, errores }
  }

  // -----------------------------------------------------------------------
  // Utilidades privadas
  // -----------------------------------------------------------------------

  private obtenerColeccionPorTipo(entidadTipo: string): string {
    const mapa: Record<string, string> = {
      proyecto: COLLECTIONS.proyectos,
      presupuesto: COLLECTIONS.presupuestos,
      proyecto_renglon: COLLECTIONS.proyecto_renglones,
      cotizacion: COLLECTIONS.cotizaciones,
      compra: COLLECTIONS.compras,
      compra_detalle: COLLECTIONS.compra_detalles,
      movimiento_bodega: COLLECTIONS.movimientos_bodega,
      movimiento_financiero: COLLECTIONS.movimientos_financieros,
      personal: COLLECTIONS.personal,
      contrato: COLLECTIONS.contratos_personal,
      asistencia_diaria: COLLECTIONS.asistencia_diaria,
      planilla: COLLECTIONS.planillas,
      planilla_detalle: COLLECTIONS.planilla_detalles,
      departamento: COLLECTIONS.departamentos,
      insumo: COLLECTIONS.insumos,
      cliente: COLLECTIONS.clientes,
    }
    return mapa[entidadTipo] ?? COLLECTIONS.operaciones_offline
  }
}

export const adaptadorFirebase = new AdaptadorFirebaseConstruccion()

export const inicializarFirebaseConstruccion = (): void => {
  if (!isFirebaseConfigured()) return
  const db = getDbInstance()
  if (db) adaptadorFirebase.inyectarFirestore(db)
}
