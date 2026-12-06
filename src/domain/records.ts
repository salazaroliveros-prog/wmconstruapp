/**
 * Capa de dominio: modelo tipado de registros y acceso seguro a campos.
 *
 * Los registros se persisten como `fields: Record<string, string>` (compatible
 * con el almacenamiento local y Firestore), pero el dominio expone lectores
 * tipados (texto, número, fecha, estado) para evitar el tipado "stringly".
 */
import { toNumber } from '../lib/format'

export interface ModuleRecord {
  id: string
  createdAt: string
  updatedAt: string
  fields: Record<string, string>
}

/** Texto de un campo ('' si no existe). */
export const fieldText = (record: ModuleRecord, key: string): string =>
  record.fields[key] ?? ''

/** Número de un campo (0 si no es numérico). */
export const fieldNumber = (record: ModuleRecord, key: string): number =>
  toNumber(record.fields[key])

/** Fecha ISO de un campo ('' si no existe). */
export const fieldDate = (record: ModuleRecord, key: string): string =>
  record.fields[key] ?? ''

/** Estado de un registro (campo `status` o 'Local' por defecto). */
export const recordStatus = (record: ModuleRecord): string =>
  record.fields.status?.trim() || 'Local'

/** Título legible de un registro según su campo de título. */
export const recordTitle = (record: ModuleRecord, titleField?: string): string => {
  if (!titleField) return 'Registro'
  return record.fields[titleField]?.trim() || 'Sin nombre'
}

/** Marca de tiempo de actualización como Date (o null). */
export const recordUpdatedAt = (record: ModuleRecord): Date | null => {
  const date = new Date(record.updatedAt)
  return Number.isNaN(date.getTime()) ? null : date
}