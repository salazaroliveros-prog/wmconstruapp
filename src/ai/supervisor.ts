/**
 * Ingeniero supervisor local: detecta atrasos, pausas, desviaciones de
 * presupuesto, varianzas EVM y sugiere rutas de ejecución y soluciones.
 * Integra análisis de varianza presupuestaria con el asesor financiero.
 */
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, fieldText, recordStatus } from '../domain/records'
import type { Portfolio, ProjectView } from '../domain/project'
import type { Insight } from './types'
import type { ProjectEVM } from './advisor'
import { formatCurrency } from '../lib/format'

export interface SupervisorAdvice {
  risks: Insight[]
  suggestions: Insight[]
  /** Análisis de varianza presupuestaria por proyecto */
  budgetVariance: ProjectBudgetVariance[]
  /** Resumen de varianza de portafolio */
  portfolioVariance: {
    totalBudget: number
    totalSpent: number
    totalVariance: number
    projectsOverBudget: number
    projectsAtRisk: number
  }
}

export interface ProjectBudgetVariance {
  projectId: string
  projectName: string
  budget: number
  spent: number
  variance: number // positivo = bajo presupuesto, negativo = sobre presupuesto
  variancePercent: number
  executionRate: number
  progress: number
  status: 'on-track' | 'at-risk' | 'over-budget' | 'critical'
  /** Días estimados para completar basado en burn rate */
  estimatedDaysToComplete?: number
  /** Costo proyectado al completar */
  projectedFinalCost?: number
}

const isOverdue = (record: ModuleRecord): boolean => {
  const status = recordStatus(record).toLowerCase()
  if (status === 'completado') return false
  const due = fieldText(record, 'dueDate')
  if (!due) return false
  const time = new Date(due).getTime()
  return !Number.isNaN(time) && time < Date.now()
}

/** Calcula varianza presupuestaria para un proyecto */
const computeBudgetVariance = (
  project: ProjectView,
  projectEVM?: ProjectEVM
): ProjectBudgetVariance => {
  const budget = project.budget
  const spent = project.spent
  const variance = budget - spent
  const variancePercent = budget > 0 ? (variance / budget) * 100 : 0
  const executionRate = project.executionRate
  const progress = project.progress

  let status: ProjectBudgetVariance['status'] = 'on-track'
  if (variance < 0) status = 'over-budget'
  else if (executionRate > 90) status = 'critical'
  else if (executionRate > 75 || variancePercent < 15) status = 'at-risk'

  // Proyección usando EVM si disponible
  let projectedFinalCost: number | undefined
  let estimatedDaysToComplete: number | undefined

  if (projectEVM && projectEVM.costPerformanceIndex > 0) {
    projectedFinalCost = projectEVM.estimateAtCompletion
    // Estimar días restantes basado en progreso actual
    if (progress > 0 && progress < 100) {
      const elapsedDays = project.startDate
        ? Math.max(1, (Date.now() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))
        : 30
      const totalEstimatedDays = elapsedDays / (progress / 100)
      estimatedDaysToComplete = Math.round(totalEstimatedDays - elapsedDays)
    }
  } else if (progress > 0 && progress < 100) {
    // Proyección simple basada en tasa actual
    projectedFinalCost = budget / (progress / 100)
    const elapsedDays = project.startDate
      ? Math.max(1, (Date.now() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))
      : 30
    const totalEstimatedDays = elapsedDays / (progress / 100)
    estimatedDaysToComplete = Math.round(totalEstimatedDays - elapsedDays)
  }

  return {
    projectId: project.id,
    projectName: project.name,
    budget,
    spent,
    variance: Math.round(variance * 100) / 100,
    variancePercent: Math.round(variancePercent * 100) / 100,
    executionRate: Math.round(executionRate * 100) / 100,
    progress,
    status,
    estimatedDaysToComplete,
    projectedFinalCost: projectedFinalCost ? Math.round(projectedFinalCost * 100) / 100 : undefined,
  }
}

export const supervisor = (
  portfolio: Portfolio,
  schedule: ModuleRecord[],
  projectEVMs: ProjectEVM[] = [],
  budgets: ModuleRecord[] = []
): SupervisorAdvice => {
  const risks: Insight[] = []
  const suggestions: Insight[] = []

  // --- Análisis de cronograma (existente) ---
  const overdue = schedule.filter(isOverdue)
  overdue.slice(0, 3).forEach((record) => {
    const task = fieldText(record, 'task') || 'Tarea'
    risks.push({
      id: `sup-overdue-${record.id}`,
      severity: 'critical',
      title: `Atraso: ${task}`,
      message: `La tarea venció el ${fieldText(record, 'dueDate')} sin completarse. Reasigna cuadrilla o ajusta la ruta.`,
    })
  })
  if (overdue.length > 3) {
    risks.push({
      id: 'sup-overdue-more',
      severity: 'warning',
      title: `${overdue.length - 3} atrasos adicionales`,
      message: 'Hay más tareas vencidas. Revisa el cronograma completo.',
    })
  }

  portfolio.projects
    .filter((project) => project.stage === 'paused')
    .forEach((project) => {
      risks.push({
        id: `sup-paused-${project.id}`,
        severity: 'warning',
        title: `Proyecto pausado: ${project.name}`,
        message: 'Reactiva o documenta el motivo de la pausa para no perder el margen.',
        project: project.name,
      })
    })

  portfolio.projects
    .filter((project) => project.stage === 'execution' && project.dueDate)
    .forEach((project) => {
      const due = new Date(project.dueDate).getTime()
      if (!Number.isNaN(due) && due < Date.now() && project.progress < 100) {
        risks.push({
          id: `sup-delay-${project.id}`,
          severity: 'warning',
          title: `Fecha vencida: ${project.name}`,
          message: `Entrega prevista ${project.dueDate} con ${project.progress}% de avance. Acelera frentes críticos.`,
          project: project.name,
        })
      }
    })

  // --- Análisis de varianza presupuestaria (NUEVO) ---
  const budgetVariance = portfolio.projects.map((project) => {
    const evm = projectEVMs.find((e) => e.projectId === project.id)
    return computeBudgetVariance(project, evm)
  })

  const projectsOverBudget = budgetVariance.filter((v) => v.variance < 0).length
  const projectsAtRisk = budgetVariance.filter((v) => v.status === 'at-risk' || v.status === 'critical').length
  const totalBudget = budgetVariance.reduce((sum, v) => sum + v.budget, 0)
  const totalSpent = budgetVariance.reduce((sum, v) => sum + v.spent, 0)
  const totalVariance = totalBudget - totalSpent

  // Alertas de varianza crítica
  budgetVariance
    .filter((v) => v.status === 'critical' || v.status === 'over-budget')
    .slice(0, 5)
    .forEach((v) => {
      const evm = projectEVMs.find((e) => e.projectId === v.projectId)
      const severity = v.status === 'critical' ? 'critical' : 'warning'
      const title = v.status === 'critical' ? `Sin margen: ${v.projectName}` : `Sobre presupuesto: ${v.projectName}`
      const message = v.status === 'critical'
        ? `Ejecución al ${v.executionRate}% (${formatCurrency(v.spent)}/${formatCurrency(v.budget)}). ${v.projectedFinalCost ? `Proyectado: ${formatCurrency(v.projectedFinalCost)}` : ''}. Congela cambios y renegocia.`
        : `Varianza ${v.variancePercent >= 0 ? '+' : ''}${v.variancePercent.toFixed(1)}% (${formatCurrency(v.variance)}). Ejecución ${v.executionRate}%. ${v.projectedFinalCost ? `Proyectado final: ${formatCurrency(v.projectedFinalCost)}` : ''}.`

      risks.push({
        id: `sup-budget-${v.projectId}`,
        severity,
        title,
        message,
        project: v.projectName,
      })
    })

  // Alertas de proyectos en riesgo (varianza < 15%)
  budgetVariance
    .filter((v) => v.status === 'at-risk' && v.variance > 0)
    .slice(0, 3)
    .forEach((v) => {
      risks.push({
        id: `sup-at-risk-${v.projectId}`,
        severity: 'warning',
        title: `Margen ajustado: ${v.projectName}`,
        message: `Disponible ${formatCurrency(v.variance)} (${v.variancePercent.toFixed(1)}%). Ejecución ${v.executionRate}%, avance ${v.progress}%. ${v.estimatedDaysToComplete ? `~${v.estimatedDaysToComplete} días para completar.` : ''} Monitorea partidas críticas.`,
        project: v.projectName,
      })
    })

  // --- Análisis de partidas APU sin ejecutar (NUEVO) ---
  const pendingAPU = budgets
    .filter((b) => fieldText(b, 'status') === 'Aprobado')
    .filter((b) => {
      const projectName = fieldText(b, 'project')
      const project = portfolio.projects.find((p) => p.name === projectName)
      return project && project.stage === 'execution'
    })

  if (pendingAPU.length > 0) {
    const pendingByProject = new Map<string, number>()
    pendingAPU.forEach((b) => {
      const project = fieldText(b, 'project')
      const qty = fieldNumber(b, 'quantity') || 0
      const price = fieldNumber(b, 'unitPrice') || 0
      const waste = fieldNumber(b, 'wasteFactor') / 100 || 0
      const amount = qty * price * (1 + waste)
      pendingByProject.set(project, (pendingByProject.get(project) || 0) + amount)
    })

    pendingByProject.forEach((amount, projectName) => {
      const project = portfolio.projects.find((p) => p.name === projectName)
      if (project) {
        risks.push({
          id: `sup-pending-apu-${project.id}`,
          severity: 'info',
          title: `Partidas pendientes: ${projectName}`,
          message: `${formatCurrency(amount)} en partidas APU aprobadas sin ejecutar. Planifica compras y programación.`,
          project: projectName,
        })
      }
    })
  }

  // --- Sugerencias generales ---
  if (risks.length === 0) {
    suggestions.push({
      id: 'sup-ok',
      severity: 'success',
      title: 'Sin bloqueos críticos',
      message: 'El portafolio no presenta atrasos, desviaciones ni varianzas presupuestarias. Mantén el ritmo y la verificación semanal.',
    })
  } else {
    suggestions.push({
      id: 'sup-plan',
      severity: 'info',
      title: 'Ruta de recuperación sugerida',
      message: '1) Prioriza tareas en ruta crítica. 2) Reasigna cuadrillas ociosas. 3) Renegocia compras con stock bajo. 4) Revisa el flujo con el asesor financiero. 5) Ejecuta partidas APU pendientes.',
    })

    // Sugerencia específica por varianza
    if (projectsOverBudget > 0) {
      suggestions.push({
        id: 'sup-budget-action',
        severity: 'warning',
        title: 'Acción requerida: Sobrecostos',
        message: `${projectsOverBudget} proyecto(s) sobre presupuesto. Revisa partidas APU, negocia con proveedores y evalúa cambios de alcance.`,
      })
    }

    if (pendingAPU.length > 0) {
      suggestions.push({
        id: 'sup-apu-action',
        severity: 'info',
        title: 'Ejecutar partidas pendientes',
        message: `${pendingAPU.length} partidas APU aprobadas sin ejecutar. Programa compras y asigna cuadrillas para convertir en costo real.`,
      })
    }
  }

  return {
    risks,
    suggestions,
    budgetVariance,
    portfolioVariance: {
      totalBudget: Math.round(totalBudget * 100) / 100,
      totalSpent: Math.round(totalSpent * 100) / 100,
      totalVariance: Math.round(totalVariance * 100) / 100,
      projectsOverBudget,
      projectsAtRisk,
    },
  }
}