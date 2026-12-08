/**
 * Utilidades de backup y restauración completa de la aplicación.
 * Exporta e importa todos los módulos de un usuario como un único archivo JSON.
 * Funciona en modo local (localStorage) y, si Firebase está configurado, escribe
 * en Firestore al restaurar.
 */
import { moduleStorageKey, type LocalModuleRecord } from '../routes/localModuleStore'
import { moduleForms } from '../routes/moduleCatalog'
import { downloadJson } from './export'
import { isFirebaseConfigured, getDbInstance } from '../firebase'
import { doc, setDoc } from 'firebase/firestore'

const MODULE_IDS = Object.keys(moduleForms)

interface BackupMetadata {
  createdAt: string
  userId: string
  version: string
  modulesCount: number
  totalRecords: number
}

interface BackupFile {
  metadata: BackupMetadata
  modules: Record<string, LocalModuleRecord[]>
}

/** Lee todos los registros de un usuario desde localStorage. */
export const readAllLocal = (userId: string): BackupFile['modules'] => {
  const modules: Record<string, LocalModuleRecord[]> = {}
  let totalRecords = 0
  let modulesCount = 0
  for (const moduleId of MODULE_IDS) {
    const key = moduleStorageKey(userId, moduleId)
    const raw = localStorage.getItem(key)
    let records: LocalModuleRecord[] = []
    if (raw) {
      try {
        records = JSON.parse(raw)
        if (!Array.isArray(records)) records = []
      } catch {
        records = []
      }
    }
    records = records.filter((r) => r && typeof r.id === 'string' && typeof r.fields === 'object')
    if (records.length > 0) modulesCount += 1
    totalRecords += records.length
    modules[moduleId] = records
  }
  return { modules, metadata: { createdAt: new Date().toISOString(), userId, version: '1.0.0', modulesCount, totalRecords } }
}

/** Crea un objeto de backup listo para descargar. */
export const createBackup = async (userId: string): Promise<{ metadata: BackupMetadata; blob: Blob }> => {
  const { modules, metadata } = readAllLocal(userId)
  const backup: BackupFile = { metadata, modules }
  const content = JSON.stringify(backup, null, 2)
  const blob = new Blob([content], { type: 'application/json' })
  return { metadata, blob }
}

/** Descarga el backup como archivo JSON. */
export const downloadBackup = (backup: { metadata: BackupMetadata; blob: Blob }): void => {
  const fileName = `wmconstruapp-backup-${backup.metadata.userId}-${new Date().toISOString().slice(0, 10)}.json`
  downloadJson(fileName, backup.blob)
}

/** Abre un selector de archivo para elegir el backup a restaurar. */
export const pickBackupFile = (): Promise<File> => {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = (event) => {
      const file = (event.target as HTMLInputElement).files?.[0]
      if (file) resolve(file)
      else reject(new Error('Cancelado'))
    }
    input.oncancel = () => reject(new Error('Cancelado'))
    input.click()
  })
}

/** Parsea un archivo de backup seleccionado. */
export const parseBackupFile = async (file: File): Promise<BackupFile> => {
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('El archivo no es un JSON válido.')
  }
  if (!parsed || typeof parsed !== 'object' || !('modules' in parsed)) {
    throw new Error('El archivo no tiene la estructura de backup de wmconstruapp.')
  }
  return parsed as BackupFile
}

/** Escribe todos los registros de un módulo a localStorage y Firestore. */
const writeModuleRecords = async (userId: string, moduleId: string, records: LocalModuleRecord[]): Promise<void> => {
  const key = moduleStorageKey(userId, moduleId)
  localStorage.setItem(key, JSON.stringify(records))
  window.dispatchEvent(new Event('wmconstruapp:records-change'))

  if (isFirebaseConfigured()) {
    const db = getDbInstance()
    if (db) {
      try {
        await setDoc(doc(db, 'moduleStates', key), { records, updatedAt: new Date().toISOString() }, { merge: true })
      } catch {
        // Firestore falló; la copia local queda como fuente de verdad.
      }
    }
  }
}

/** Restaura un backup sobrescribiendo los datos actuales. */
export const restoreFromFile = async (userId: string, backup: BackupFile, { mode = 'local' }: { mode?: 'local' | 'firestore' } = {}): Promise<void> => {
  const modules = backup.modules ?? {}
  const moduleIds = Object.keys(modules)

  for (const moduleId of moduleIds) {
    const records = modules[moduleId]
    if (!Array.isArray(records)) continue
    const validRecords = records.filter((r) => r && typeof r.id === 'string' && typeof r.fields === 'object' && typeof r.createdAt === 'string' && typeof r.updatedAt === 'string')
    if (mode === 'local') {
      await writeModuleRecords(userId, moduleId, validRecords)
    } else {
      const db = getDbInstance()
      if (db) {
        const key = moduleStorageKey(userId, moduleId)
        await setDoc(doc(db, 'moduleStates', key), { records: validRecords, updatedAt: new Date().toISOString() }, { merge: true })
        localStorage.setItem(key, JSON.stringify(validRecords))
        window.dispatchEvent(new Event('wmconstruapp:records-change'))
      }
    }
  }

  // Notificar a los listeners que los datos cambiaron para refrescar el dashboard.
  window.dispatchEvent(new Event('wmconstruapp:records-change'))
}
