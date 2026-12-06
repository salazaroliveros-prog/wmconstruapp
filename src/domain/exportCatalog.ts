/**
 * Catálogo de categorías exportables desde el Centro de informes.
 * Cada categoría define qué módulo consume y cómo construir el documento.
 */
import type { ModuleRecord } from './records'
import { moduleForms } from '../routes/moduleCatalog'
import {
  buildBudgetDocument,
  buildExpenseReport,
  buildGenericDocument,
  buildIncomeReport,
  type ReportDocument,
} from './reports'

export interface ExportCategory {
  id: string
  label: string
  description: string
  moduleId: string
  icon: string
  build: (records: ModuleRecord[]) => ReportDocument
}

const generic = (moduleId: string, title: string) => (records: ModuleRecord[]): ReportDocument => {
  const form = moduleForms[moduleId]
  return buildGenericDocument(records, form, title)
}

export const exportCategories: ExportCategory[] = [
  {
    id: 'presupuesto',
    label: 'Presupuesto / APU',
    description: 'Resumen de renglones y renglones con cantidades, precios unitarios y totales.',
    moduleId: 'budgets',
    icon: '▤',
    build: (records) => buildBudgetDocument(records),
  },
  {
    id: 'gastos',
    label: 'Informe de gastos',
    description: 'Gastos por proyecto, fecha y estado, con total consolidado.',
    moduleId: 'expenses',
    icon: '◈',
    build: (records) => buildExpenseReport(records),
  },
  {
    id: 'ingresos',
    label: 'Informe de ingresos',
    description: 'Facturación FEL emitida, estado de cobro y totales.',
    moduleId: 'invoices',
    icon: '◆',
    build: (records) => buildIncomeReport(records),
  },
  {
    id: 'cotizaciones',
    label: 'Cotizaciones',
    description: 'Propuestas comerciales con montos y estado de aprobación.',
    moduleId: 'quotes',
    icon: '◇',
    build: generic('quotes', 'Informe de cotizaciones'),
  },
  {
    id: 'proyectos',
    label: 'Portafolio de proyectos',
    description: 'Proyectos con presupuesto, avance y responsables.',
    moduleId: 'projects',
    icon: '▦',
    build: generic('projects', 'Portafolio de proyectos'),
  },
  {
    id: 'inventario',
    label: 'Inventario valorado',
    description: 'Existencias por bodega, mínimos y unidades.',
    moduleId: 'inventory',
    icon: '▣',
    build: generic('inventory', 'Inventario y existencias'),
  },
  {
    id: 'planilla',
    label: 'Planilla',
    description: 'Registros de planilla con montos brutos, deducciones y estado.',
    moduleId: 'payroll',
    icon: '▥',
    build: generic('payroll', 'Informe de planilla'),
  },
  {
    id: 'cronograma',
    label: 'Cronograma',
    description: 'Tareas e hitos con fechas y estado de avance.',
    moduleId: 'schedule',
    icon: '▧',
    build: generic('schedule', 'Cronograma e hitos'),
  },
  {
    id: 'maquinaria',
    label: 'Maquinaria',
    description: 'Flota de equipos, código, proyecto y disponibilidad.',
    moduleId: 'machinery',
    icon: '▨',
    build: generic('machinery', 'Control de maquinaria'),
  },
  {
    id: 'personal',
    label: 'Personal',
    description: 'Directorio de personal, puesto, proyecto y estado.',
    moduleId: 'staff',
    icon: '▩',
    build: generic('staff', 'Directorio de personal'),
  },
]

export const getExportCategory = (id: string): ExportCategory | undefined =>
  exportCategories.find((category) => category.id === id)