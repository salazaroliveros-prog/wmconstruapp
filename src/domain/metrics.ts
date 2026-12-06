/**
 * Métricas de negocio del dashboard.
 * Consolida los registros de todos los módulos en indicadores ejecutivos
 * (proyectos, presupuesto, ejecución, avance, embudo comercial, alertas).
 */
import type { ModuleRecord } from './records'
import { fieldNumber, recordStatus, recordTitle } from './records'
import { avgField, countByStatus, sumField } from './selectors'

export type RecordsByModule = Record<string, ModuleRecord[]>

export interface ActivityItem {
  id: string
  moduleId: string
  moduleLabel: string
  title: string
  status: string
  updatedAt: string
}

export interface QuoteFunnel {
  total: number
  approved: number
  pending: number
  amount: number
}

export interface DashboardMetrics {
  hasProjects: boolean
  hasBudget: boolean
  activeProjects: number
  totalBudget: number
  executedBudget: number
  availableBudget: number
  executionRate: number
  avgProgress: number
  totalExpenses: number
  quotes: QuoteFunnel
  overdueTasks: number
  lowStockItems: number
  inventoryValue: number
  headcount: number
  recentActivity: ActivityItem[]
}

const isOverdue = (record: ModuleRecord): boolean => {
  const status = recordStatus(record).toLowerCase()
  if (status === 'completado') return false
  if (status === 'atrasado') return true
  const due = record.fields.dueDate
  if (!due) return false
  const dueTime = new Date(due).getTime()
  if (Number.isNaN(dueTime)) return false
  return dueTime < Date.now() && status !== 'completado'
}

const isLowStock = (record: ModuleRecord): boolean => {
  const quantity = fieldNumber(record, 'quantity')
  const minimum = fieldNumber(record, 'minimum')
  return minimum > 0 && quantity <= minimum
}

/**
 * Calcula las métricas consolidadas a partir de los registros por módulo.
 * `moduleLabels` mapea moduleId -> etiqueta legible para la actividad reciente.
 */
export const computeDashboardMetrics = (
  byModule: RecordsByModule,
  moduleLabels: Record<string, string> = {},
): DashboardMetrics => {
  const projects = byModule.projects ?? []
  const budgets = byModule.budgets ?? []
  const quotes = byModule.quotes ?? []
  const schedule = byModule.schedule ?? []
  const expenses = byModule.expenses ?? []
  const inventory = byModule.inventory ?? []
  const staff = byModule.staff ?? []
  const invoices = byModule.invoices ?? []

  const totalBudget = projects.reduce((sum, project) => sum + fieldNumber(project, 'budget'), 0)
  const executedBudget =
    sumField(expenses, 'amount') + sumField(invoices, 'amount') + sumField(budgets, 'unitPrice')
  const availableBudget = Math.max(totalBudget - executedBudget, 0)
  const executionRate = totalBudget > 0 ? Math.min((executedBudget / totalBudget) * 100, 100) : 0

  const quoteFunnel: QuoteFunnel = {
    total: quotes.length,
    approved: countByStatus(quotes, 'Aprobada'),
    pending: countWherePending(quotes),
    amount: sumField(quotes, 'amount'),
  }

  // Actividad reciente: últimos registros actualizados entre todos los módulos.
  const activity: ActivityItem[] = []
  for (const [moduleId, records] of Object.entries(byModule)) {
    for (const record of records) {
      activity.push({
        id: `${moduleId}:${record.id}`,
        moduleId,
        moduleLabel: moduleLabels[moduleId] ?? moduleId,
        title: recordTitle(record, titleFieldFor(moduleId)),
        status: recordStatus(record),
        updatedAt: record.updatedAt,
      })
    }
  }
  const recentActivity = [...activity]
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))
    .slice(0, 5)

  return {
    hasProjects: projects.length > 0,
    hasBudget: totalBudget > 0,
    activeProjects: projects.length,
    totalBudget,
    executedBudget,
    availableBudget,
    executionRate,
    avgProgress: avgField(projects, 'progress'),
    totalExpenses: sumField(expenses, 'amount'),
    quotes: quoteFunnel,
    overdueTasks: schedule.filter(isOverdue).length,
    lowStockItems: inventory.filter(isLowStock).length,
    inventoryValue: inventory.reduce((sum, item) => sum + fieldNumber(item, 'quantity'), 0),
    headcount: staff.length,
    recentActivity,
  }
}

const countWherePending = (quotes: ModuleRecord[]): number =>
  quotes.filter((quote) => {
    const status = recordStatus(quote).toLowerCase()
    return status === 'enviada' || status === 'borrador'
  }).length

/** Campo de título por módulo (para la actividad reciente). */
const titleFieldFor = (moduleId: string): string | undefined => {
  switch (moduleId) {
    case 'projects':
    case 'machinery':
    case 'staff':
    case 'team':
    case 'inventory':
      return 'name'
    case 'budgets':
    case 'expenses':
      return 'concept'
    case 'quotes':
      return 'client'
    case 'schedule':
      return 'task'
    case 'payroll':
      return 'employee'
    case 'invoices':
      return 'number'
    case 'reports':
      return 'title'
    case 'ai':
      return 'question'
    case 'gmail':
      return 'subject'
    case 'settings':
      return 'company'
    default:
      return undefined
  }
}