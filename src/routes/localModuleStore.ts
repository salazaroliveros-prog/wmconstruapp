import { useState, useEffect, useCallback } from 'react'
import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  type DocumentSnapshot,
} from 'firebase/firestore'
import { getDbInstance } from '../firebase'

export interface LocalModuleRecord {
  id: string
  createdAt: string
  updatedAt: string
  fields: Record<string, string>
}

/**
 * Clave de documento en Firestore para un usuario y módulo dados.
 * Se guarda un documento por combinación (uid, moduleId) que contiene el array de registros.
 */
export const moduleStorageKey = (uid: string, moduleId: string) =>
  `constructerp:firestore:v1:${encodeURIComponent(uid)}:${moduleId}`

const collectionName = 'moduleStates'

const parseSnapshot = (snapshot: DocumentSnapshot | null): LocalModuleRecord[] => {
  if (!snapshot?.exists()) return []
  const data = snapshot.data()
  if (!data || !Array.isArray(data.records)) return []
  return data.records.filter((record: any): record is LocalModuleRecord =>
    typeof record?.id === 'string' &&
    typeof record?.createdAt === 'string' &&
    typeof record?.updatedAt === 'string' &&
    record.fields !== null &&
    typeof record.fields === 'object' &&
    !Array.isArray(record.fields) &&
    Object.values(record.fields).every((value: any) => typeof value === 'string')
  )
}

/**
 * Hook que lee y guarda los registros de un módulo en Firestore.
 * Mantiene la misma firma que la versión localStorage para ser compatible con ModuleView.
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

      const unsubscribe = onSnapshot(docRef, (snapshot) => {
        setRecords(parseSnapshot(snapshot))
      })

      return () => unsubscribe()
    }

    // Firebase no configurado: respaldo de registros en localStorage del navegador.
    const load = () => {
      try {
        const raw = localStorage.getItem(key)
        setRecords(raw ? JSON.parse(raw) : [])
      } catch {
        setRecords([])
      }
    }

    load()

    const handleStorage = (event: StorageEvent) => {
      if (event.key === key) load()
    }
    window.addEventListener('storage', handleStorage)

    return () => window.removeEventListener('storage', handleStorage)
  }, [uid, moduleId, key])

  const save = useCallback((nextRecords: LocalModuleRecord[]): boolean => {
    try {
      const db = getDbInstance()
      if (db) {
        const docRef = doc(db, collectionName, key)
        // setDoc es async; se ejecuta en segundo plano para mantener la firma síncrona original.
        void setDoc(
          docRef,
          {
            records: nextRecords,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        )
        return true
      }
      localStorage.setItem(key, JSON.stringify(nextRecords))
      setRecords(nextRecords)
      return true
    } catch {
      return false
    }
  }, [key])

  const getSnapshot = useCallback(async (): Promise<LocalModuleRecord[]> => {
    try {
      const db = getDbInstance()
      if (db) {
        const docRef = doc(db, collectionName, key)
        const snapshot = await getDoc(docRef)
        return parseSnapshot(snapshot)
      }
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  }, [key])

  return {
    key,
    records,
    save,
    getSnapshot,
  }
}

