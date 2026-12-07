/**
 * Hook agregador: reúne los registros de todos los módulos de un usuario.
 * - Con Firebase: se suscribe a cada documento con onSnapshot.
 * - Sin Firebase: lee localStorage y escucha cambios (storage + evento interno).
 */
import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { getDbInstance } from '../firebase'
import { moduleForms } from './moduleCatalog'
import { moduleStorageKey, type LocalModuleRecord } from './localModuleStore'
import { RECORDS_CHANGE_EVENT } from '../lib/events'

export type AllModuleRecords = Record<string, LocalModuleRecord[]>

const moduleIds = Object.keys(moduleForms)

const readLocal = (uid: string): AllModuleRecords => {
  const result: AllModuleRecords = {}
  for (const moduleId of moduleIds) {
    const key = moduleStorageKey(uid, moduleId)
    try {
      const raw = localStorage.getItem(key)
      result[moduleId] = raw ? JSON.parse(raw) : []
    } catch {
      result[moduleId] = []
    }
  }
  return result
}

export const useAllModuleRecords = (uid: string): AllModuleRecords => {
  const [all, setAll] = useState<AllModuleRecords>({})

  useEffect(() => {
    if (!uid) {
      setAll({})
      return
    }

    const db = getDbInstance()
    if (db) {
      const unsubscribers = moduleIds.map((moduleId) => {
        const key = moduleStorageKey(uid, moduleId)
        const docRef = doc(db, 'moduleStates', key)
        return onSnapshot(
          docRef,
          (snapshot) => {
            const data = snapshot.data()
            const records = data && Array.isArray(data.records) ? (data.records as LocalModuleRecord[]) : []
            setAll((current) => ({ ...current, [moduleId]: records }))
          },
          () => {
            // Sin permiso/red para este módulo: usa el respaldo local disponible.
            try {
              const raw = localStorage.getItem(key)
              const parsed = raw ? JSON.parse(raw) : []
              setAll((current) => ({ ...current, [moduleId]: Array.isArray(parsed) ? parsed : [] }))
            } catch {
              setAll((current) => ({ ...current, [moduleId]: [] }))
            }
          },
        )
      })
      return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
    }

    const refresh = () => setAll(readLocal(uid))
    refresh()

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('wmconstruapp:firestore:v1')) refresh()
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener(RECORDS_CHANGE_EVENT, refresh)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(RECORDS_CHANGE_EVENT, refresh)
    }
  }, [uid])

  return all
}