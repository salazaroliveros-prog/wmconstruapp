/**
 * Selectores puros de dominio.
 * Funciones sin efectos secundarios para agregar información de registros.
 * Base de las métricas del dashboard y de cualquier vista de resumen.
 */
import type { ModuleRecord } from './records'
import { fieldNumber } from './records'

/** Suma el campo numérico indicado en todos los registros. */
export const sumField = (records: ModuleRecord[], key: string): number =>
  records.reduce((total, record) => total + fieldNumber(record, key), 0)

/** Promedio del campo numérico indicado (0 si no hay registros). */
export const avgField = (records: ModuleRecord[], key: string): number =>
  records.length === 0 ? 0 : sumField(records, key) / records.length

/** Cuenta los registros cuyo campo de estado coincide (sin distinguir mayúsculas). */
export const countByStatus = (records: ModuleRecord[], status: string): number => {
  const target = status.trim().toLowerCase()
  return records.filter((record) => (record.fields.status ?? '').trim().toLowerCase() === target).length
}

/** Agrupa y suma un campo numérico por el valor de otro campo. */
export const groupSumBy = (
  records: ModuleRecord[],
  keyField: string,
  valueField: string,
): Record<string, number> => {
  const result: Record<string, number> = {}
  for (const record of records) {
    const key = (record.fields[keyField] ?? '').trim() || 'Sin definir'
    result[key] = (result[key] ?? 0) + fieldNumber(record, valueField)
  }
  return result
}

/** Cuenta los registros que cumplen un predicado. */
export const countWhere = <T>(items: T[], predicate: (item: T) => boolean): number =>
  items.reduce((count, item) => (predicate(item) ? count + 1 : count), 0)

/** Ordena registros por fecha de actualización descendente (más recientes primero). */
export const sortByUpdatedDesc = (records: ModuleRecord[]): ModuleRecord[] =>
  [...records].sort((a, b) => {
    const ta = new Date(a.updatedAt).getTime() || 0
    const tb = new Date(b.updatedAt).getTime() || 0
    return tb - ta
  })