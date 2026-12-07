/**
 * Hook agregador: reúne los registros de todos los módulos de un usuario.
 * - Con Firebase: se suscribe a cada documento con onSnapshot.
 * - Sin Firebase: lee localStorage y escucha cambios (storage + evento interno).
 */
import { useEffect, useState } from 'react'
import { doc, onSnapshot, getDoc } from 'firebase/firestore'
import { getDbInstance } from '../firebase'
import { moduleForms } from './moduleCatalog'
import { moduleStorageKey, type LocalModuleRecord } from './localModuleStore'
import { RECORDS_CHANGE_EVENT } from '../lib/events'
import { withFirestoreRetry } from '../lib/retry'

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
      const unsubscribers: Array<() => void> = []
      let mounted = true

      const setupSubscriptions = async () => {
        for (const moduleId of moduleIds) {
          const key = moduleStorageKey(uid, moduleId)
          const docRef = doc(db, 'moduleStates', key)

          try {
            // Usar getDoc con reintentos para la carga inicial
            const snapshot = await withFirestoreRetry(() => getDoc(docRef) as Promise<import('firebase/firestore').DocumentSnapshot>)
            if (!mounted) return
            const data = snapshot.data()
            const records = data && Array.isArray(data.records) ? (data.records as LocalModuleRecord[]) : []
            setAll((current) => ({ ...current, [moduleId]: records }))
          } catch (error) {
            if (!mounted) return
            console.warn(`[useAllModuleRecords] Initial load failed for ${moduleId}:`, error)
            // Fallback a localStorage
            try {
              const raw = localStorage.getItem(key)
              const parsed = raw ? JSON.parse(raw) : []
              setAll((current) => ({ ...current, [moduleId]: Array.isArray(parsed) ? parsed : [] }))
            } catch {
              setAll((current) => ({ ...current, [moduleId]: [] }))
            }
          }

          // Suscripción en tiempo real
          const unsubscribe = onSnapshot(
            docRef,
            (snapshot) => {
              if (!mounted) return
              const data = snapshot.data()
              const records = data && Array.isArray(data.records) ? (data.records as LocalModuleRecord[]) : []
              setAll((current) => ({ ...current, [moduleId]: records }))
            },
            (error) => {
              if (!mounted) return
              console.warn(`[useAllModuleRecords] Subscription error for ${moduleId}:`, error)
              // Fallback a localStorage en error de suscripción
              try {
                const raw = localStorage.getItem(key)
                const parsed = raw ? JSON.parse(raw) : []
                setAll((current) => ({ ...current, [moduleId]: Array.isArray(parsed) ? parsed : [] }))
              } catch {
                setAll((current) => ({ ...current, [moduleId]: [] }))
              }
            },
          )
          unsubscribers.push(unsubscribe)
        }
      }

      setupSubscriptions()

      return () => {
        mounted = false
        unsubscribers.forEach((unsubscribe) => unsubscribe())
      }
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