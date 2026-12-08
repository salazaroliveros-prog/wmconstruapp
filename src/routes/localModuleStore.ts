import { useState, useEffect, useCallback } from 'react'
import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  type DocumentSnapshot,
} from 'firebase/firestore'
import { getDbInstance } from '../firebase'
import type { ModuleRecord } from '../domain/records'
import { RECORDS_CHANGE_EVENT } from '../lib/events'
import { withFirestoreRetry } from '../lib/retry'

export type LocalModuleRecord = ModuleRecord

/**
 * Evento que notifica cambios de registros en modo local (misma pestaña).
 * Lo escucha el hook agregador `useAllModuleRecords` para refrescar el dashboard.
 */
export { RECORDS_CHANGE_EVENT }

/**
 * Clave de documento en Firestore/localStorage para un usuario y módulo dados.
 * Se guarda un documento por combinación (uid, moduleId) que contiene el array de registros.
 */
export const moduleStorageKey = (uid: string, moduleId: string) =>
  `wmconstruapp:firestore:v1:${encodeURIComponent(uid)}:${moduleId}`

const collectionName = 'moduleStates'

const isRecord = (value: unknown): value is LocalModuleRecord => {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string' &&
    record.fields !== null &&
    typeof record.fields === 'object' &&
    !Array.isArray(record.fields) &&
    Object.values(record.fields as Record<string, unknown>).every((field) => typeof field === 'string')
  )
}

const parseSnapshot = (snapshot: DocumentSnapshot | null): LocalModuleRecord[] => {
  if (!snapshot?.exists()) return []
  const data = snapshot.data()
  if (!data || !Array.isArray(data.records)) return []
  return (data.records as unknown[]).filter(isRecord)
}

const parseLocal = (raw: string | null): LocalModuleRecord[] => {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isRecord) : []
  } catch {
    return []
  }
}

const writeToLocalStorage = (key: string, nextRecords: LocalModuleRecord[], setRecords: React.Dispatch<React.SetStateAction<LocalModuleRecord[]>>): boolean => {
  try {
    localStorage.setItem(key, JSON.stringify(nextRecords))
    setRecords(nextRecords)
    window.dispatchEvent(new Event(RECORDS_CHANGE_EVENT))
    return true
  } catch {
    return false
  }
}

/**
 * Hook que lee y guarda los registros de un módulo (Firestore o localStorage).
 * Mantiene la firma compatible con ModuleView.
 */
export const useLocalModuleRecords = (uid: string, moduleId: string) => {
  const [records, setRecords] = useState<LocalModuleRecord[]>([])
  const key = moduleStorageKey(uid, moduleId)

  useEffect(() => {
    if (!uid || !moduleId) {
      setRecords([])
      return
    }

    const db = getDbInstance()
    if (db) {
      const docRef = doc(db, collectionName, key)
      const unsubscribe = onSnapshot(
        docRef,
        (snapshot) => {
          setRecords(parseSnapshot(snapshot))
        },
        (error) => {
          // Firestore rechazó la suscripción (reglas/red): usa el respaldo local.
          console.warn('[useLocalModuleRecords] Firestore subscription error, falling back to localStorage:', error)
          setRecords(parseLocal(localStorage.getItem(key)))
        },
      )
      return () => unsubscribe()
    }

    // Firebase no configurado: respaldo en localStorage del navegador.
    const load = () => setRecords(parseLocal(localStorage.getItem(key)))
    load()

    const handleStorage = (event: StorageEvent) => {
      if (event.key === key) load()
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [uid, moduleId, key])

  const save = useCallback(async (nextRecords: LocalModuleRecord[]): Promise<boolean> => {
    const db = getDbInstance()
    if (db) {
      try {
        const docRef = doc(db, collectionName, key)
        await withFirestoreRetry(() =>
          setDoc(
            docRef,
            { records: nextRecords, updatedAt: new Date().toISOString() },
            { merge: true },
          )
        )
        // Espejo local siempre actualizado: lecturas en otras pestañas/hooks
        // (useAllModuleRecords) ven el dato inmediatamente tras escribir.
        return writeToLocalStorage(key, nextRecords, setRecords)
      } catch (error) {
        console.warn('[useLocalModuleRecords] Firestore write failed after retries, falling back to localStorage:', error)
        return writeToLocalStorage(key, nextRecords, setRecords)
      }
    }
    return writeToLocalStorage(key, nextRecords, setRecords)
  }, [key])

  const getSnapshot = useCallback(async (): Promise<LocalModuleRecord[]> => {
    try {
      const db = getDbInstance()
      if (db) {
        const docRef = doc(db, collectionName, key)
        const snapshot = await getDoc(docRef)
        return parseSnapshot(snapshot)
      }
      return parseLocal(localStorage.getItem(key))
    } catch {
      return []
    }
  }, [key])

  return { key, records, save, getSnapshot }
}