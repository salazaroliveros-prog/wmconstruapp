/**
 * Modelo tipado de portafolio de proyectos para el dashboard profesional.
 * Deriva una vista enriquecida a partir de los registros genéricos de los
 * módulos (projects, budgets, expenses, schedule), sin acoplarse al render.
 */
import type { ModuleRecord } from './records'
import { fieldNumber, fieldText } from './records'

export type ProjectStage = 'planning' | 'execution' | 'paused' | 'completed'

export interface StageMeta {
  id: ProjectStage
  label: string
  /** Clase CSS de badge. */
  className: string
  color: string
}

export const STAGES: Record<ProjectStage, StageMeta> = {
  planning: { id: 'planning', label: 'Planificación', className: 'stage-planning', color: '#38bdf8' },
  execution: { id: 'execution', label: 'En ejecución', className: 'stage-execution', color: '#e3a81c' },
  paused: { id: 'paused', label: 'Pausado', className: 'stage-paused', color: '#f0b429' },
  completed: { id: 'completed', label: 'Finalizado', className: 'stage-completed', color: '#2fbf7f' },
}

export const STAGE_ORDER: ProjectStage[] = ['planning', 'execution', 'paused', 'completed']

export interface ProjectView {
  id: string
  name: string
  code: string
  client: string
  location: string
  department: string
  area: number
  budget: number
  spent: number
  available: number
  executionRate: number
  progress: number
  stage: ProjectStage
  stageMeta: StageMeta
  startDate: string
  dueDate: string
  updatedAt: string
}

export interface PortfolioSummary {
  total: number
  planning: number
  execution: number
  paused: number
  completed: number
  totalBudget: number
  totalSpent: number
  totalAvailable: number
  avgProgress: number
  executionRate: number
}

export interface Portfolio {
  projects: ProjectView[]
  summary: PortfolioSummary
}

const STAGE_FROM_LABEL: Record<string, ProjectStage> = {
  planificación: 'planning',
  'en ejecución': 'execution',
  ejecución: 'execution',
  pausado: 'paused',
  finalizado: 'completed',
  completado: 'completed',
}

export const normalize = (value: string): string => value.trim().toLowerCase()

/** Deduce la etapa: explícita (campo `stage`) o heurística por avance. */
export const deriveStage = (record: ModuleRecord): ProjectStage => {
  const explicit = STAGE_FROM_LABEL[normalize(fieldText(record, 'stage'))]
  if (explicit) return explicit
  const progress = fieldNumber(record, 'progress')
  if (progress >= 100) return 'completed'
  if (progress > 0) return 'execution'
  return 'planning'
}

/** Presupuesto total de un proyecto: suma de partidas APU aprobadas. */
const computeBudget = (projectName: string, budgets: ModuleRecord[]): number =>
  budgets
    .filter((record) => normalize(fieldText(record, 'project')) === normalize(projectName))
    .filter((record) => fieldText(record, 'status') === 'Aprobado')
    .reduce((sum, record) => {
      const quantity = fieldNumber(record, 'quantity') || 0
      const unitPrice = fieldNumber(record, 'unitPrice') || 0
      const wasteFactor = fieldNumber(record, 'wasteFactor') / 100 || 0
      return sum + quantity * unitPrice * (1 + wasteFactor)
    }, 0)

/** Gasto asociado a un proyecto (gastos + partidas APU ejecutadas que lo referencian). */
const computeSpent = (projectName: string, budgets: ModuleRecord[], expenses: ModuleRecord[]): number => {
  const fromExpenses = expenses
    .filter((record) => normalize(fieldText(record, 'project')) === normalize(projectName))
    .reduce((sum, record) => sum + fieldNumber(record, 'amount'), 0)
  const fromBudgets = budgets
    .filter((record) => normalize(fieldText(record, 'project')) === normalize(projectName))
    .filter((record) => fieldText(record, 'status') === 'Ejecutado')
    .reduce((sum, record) => {
      const quantity = fieldNumber(record, 'quantity') || 0
      const unitPrice = fieldNumber(record, 'unitPrice') || 0
      const wasteFactor = fieldNumber(record, 'wasteFactor') / 100 || 0
      return sum + quantity * unitPrice * (1 + wasteFactor)
    }, 0)
  return fromExpenses + fromBudgets
}

export const buildProjectView = (
  record: ModuleRecord,
  budgets: ModuleRecord[],
  expenses: ModuleRecord[],
): ProjectView => {
  const name = fieldText(record, 'name') || 'Sin nombre'
  const budget = computeBudget(name, budgets)
  const spent = computeSpent(name, budgets, expenses)
  const available = Math.max(budget - spent, 0)
  const progress = Math.min(fieldNumber(record, 'progress'), 100)
  const stage = deriveStage(record)
  return {
    id: record.id,
    name,
    code: fieldText(record, 'code'),
    client: fieldText(record, 'client'),
    location: fieldText(record, 'location'),
    department: fieldText(record, 'department') || 'Guatemala',
    area: fieldNumber(record, 'area'),
    budget,
    spent,
    available,
    executionRate: budget > 0 ? Math.min((spent / budget) * 100, 100) : 0,
    progress,
    stage,
    stageMeta: STAGES[stage],
    startDate: fieldText(record, 'startDate'),
    dueDate: fieldText(record, 'dueDate'),
    updatedAt: record.updatedAt,
  }
}

export const buildPortfolio = (byModule: Record<string, ModuleRecord[]>): Portfolio => {
  const projectRecords = byModule.projects ?? []
  const budgets = byModule.budgets ?? []
  const expenses = byModule.expenses ?? []
  const projects = projectRecords
    .map((record) => buildProjectView(record, budgets, expenses))
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))

  const totalBudget = projects.reduce((sum, project) => sum + project.budget, 0)
  const totalSpent = projects.reduce((sum, project) => sum + project.spent, 0)
  const summary: PortfolioSummary = {
    total: projects.length,
    planning: projects.filter((project) => project.stage === 'planning').length,
    execution: projects.filter((project) => project.stage === 'execution').length,
    paused: projects.filter((project) => project.stage === 'paused').length,
    completed: projects.filter((project) => project.stage === 'completed').length,
    totalBudget,
    totalSpent,
    totalAvailable: Math.max(totalBudget - totalSpent, 0),
    avgProgress: projects.length
      ? Math.round(projects.reduce((sum, project) => sum + project.progress, 0) / projects.length)
      : 0,
    executionRate: totalBudget > 0 ? Math.min((totalSpent / totalBudget) * 100, 100) : 0,
  }

  return { projects, summary }
}