/**
 * Departamentos de Guatemala y costos de referencia por m².
 * Referencia local editable (no requiere servicios externos). Los valores son
 * estimaciones base para materiales y mano de obra en GTQ por m², ajustadas por
 * un factor regional (1.0 = Guatemala metropolitano).
 */

export interface DepartmentCost {
  name: string
  /** Factor regional sobre el costo base. */
  factor: number
  /** Costo base de materiales por m² (GTQ). */
  materialPerM2: number
  /** Costo base de mano de obra por m² (GTQ). */
  laborPerM2: number
}

const BASE_MATERIAL = 1850
const BASE_LABOR = 720

const build = (name: string, factor: number): DepartmentCost => ({
  name,
  factor,
  materialPerM2: Math.round(BASE_MATERIAL * factor),
  laborPerM2: Math.round(BASE_LABOR * factor),
})

export const DEPARTMENTS: DepartmentCost[] = [
  build('Guatemala', 1.12),
  build('Alta Verapaz', 0.88),
  build('Baja Verapaz', 0.86),
  build('Chimaltenango', 0.95),
  build('Chiquimula', 0.84),
  build('El Progreso', 0.9),
  build('Escuintla', 0.93),
  build('Huehuetenango', 0.87),
  build('Izabal', 0.89),
  build('Jalapa', 0.83),
  build('Jutiapa', 0.85),
  build('Petén', 0.91),
  build('Quetzaltenango', 1.0),
  build('Quiché', 0.85),
  build('Retalhuleu', 0.9),
  build('Sacatepéquez', 1.05),
  build('San Marcos', 0.86),
  build('Santa Rosa', 0.84),
  build('Sololá', 0.92),
  build('Suchitepéquez', 0.9),
  build('Totonicapán', 0.88),
  build('Zacapa', 0.85),
]

export const DEPARTMENT_NAMES = DEPARTMENTS.map((department) => department.name)

export const getDepartment = (name: string): DepartmentCost | undefined =>
  DEPARTMENTS.find((department) => department.name === name)

/** Devuelve el costo de un departamento (o Guatemala por defecto). */
export const resolveDepartment = (name: string | undefined): DepartmentCost =>
  getDepartment(name ?? '') ?? DEPARTMENTS[0]