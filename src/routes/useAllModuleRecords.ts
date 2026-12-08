/**
 * Hook agregador: reúne los registros de todos los módulos de un usuario.
 * - Con Firebase: se suscribe a cada documento con onSnapshot.
 * - Sin Firebase: lee localStorage y escucha cambios (storage + evento interno).
 */
import { useEffect, useState } from 'react'
import { doc, onSnapshot, getDoc, setDoc } from 'firebase/firestore'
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

      // Cuando se recupera la conexión, sube a Firestore los cambios que se
      // guardaron solo en localStorage mientras se estuvo offline.
      /** Fusiona dos arrays de registros por `id`, conservando el de `updatedAt` más reciente. */
      const mergeRecords = (remote: LocalModuleRecord[], local: LocalModuleRecord[]): LocalModuleRecord[] => {
        const byId = new Map<string, LocalModuleRecord>()
        for (const record of [...remote, ...local]) {
          const existing = byId.get(record.id)
          if (!existing) {
            byId.set(record.id, record)
            continue
          }
          const tRemote = new Date(existing.updatedAt).getTime() || 0
          const tCandidate = new Date(record.updatedAt).getTime() || 0
          if (tCandidate > tRemote) {
            byId.set(record.id, record)
          }
        }
        return [...byId.values()].sort(
          (a, b) => (new Date(b.updatedAt).getTime() || 0) - (new Date(a.updatedAt).getTime() || 0)
        )
      }

      const flushLocalToFirestore = async (): Promise<void> => {
        const db = getDbInstance()
        if (!db) return
        for (const moduleId of moduleIds) {
          const key = moduleStorageKey(uid, moduleId)
          const raw = localStorage.getItem(key)
          if (!raw) continue
          let localRecords: LocalModuleRecord[]
          try {
            localRecords = JSON.parse(raw)
          } catch {
            continue
          }
          if (!Array.isArray(localRecords) || localRecords.length === 0) continue
          try {
            const docRef = doc(db, 'moduleStates', key)
            // Leer la versión remota para hacer un merge fino (no sobrescribir
            // cambios hechos en otro dispositivo mientras se estuvo offline).
            const remoteSnapshot = await withFirestoreRetry(() => getDoc(docRef))
            const remoteRecords: LocalModuleRecord[] = remoteSnapshot.exists()
              && Array.isArray(remoteSnapshot.data()?.records)
              ? (remoteSnapshot.data().records as LocalModuleRecord[])
              : []
            const merged = mergeRecords(remoteRecords, localRecords)
            await withFirestoreRetry(() =>
              setDoc(docRef, { records: merged, updatedAt: new Date().toISOString() }, { merge: true })
            )
          } catch {
            // Reintento diferido: se volverá a disparar en el próximo evento online.
          }
        }
      }

      const handleOnline = (): void => {
        void flushLocalToFirestore()
      }
      window.addEventListener('online', handleOnline)

      return () => {
        mounted = false
        window.removeEventListener('online', handleOnline)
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