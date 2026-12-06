/**
 * Ingeniero supervisor local: detecta atrasos, pausas y desviaciones de
 * presupuesto, y sugiere rutas de ejecución y soluciones.
 */
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, fieldText, recordStatus } from '../domain/records'
import type { Portfolio } from '../domain/project'
import type { Insight } from './types'

export interface SupervisorAdvice {
  risks: Insight[]
  suggestions: Insight[]
}

const isOverdue = (record: ModuleRecord): boolean => {
  const status = recordStatus(record).toLowerCase()
  if (status === 'completado') return false
  const due = fieldText(record, 'dueDate')
  if (!due) return false
  const time = new Date(due).getTime()
  return !Number.isNaN(time) && time < Date.now()
}

export const supervisor = (portfolio: Portfolio, schedule: ModuleRecord[]): SupervisorAdvice => {
  const risks: Insight[] = []
  const suggestions: Insight[] = []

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
    .filter((project) => project.stage === 'execution' && project.executionRate >= 95)
    .forEach((project) => {
      risks.push({
        id: `sup-budget-${project.id}`,
        severity: 'critical',
        title: `Sin margen: ${project.name}`,
        message: `Ejecución al ${Math.round(project.executionRate)}%. Congela cambios de alcance y renegocia con proveedores.`,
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

  if (risks.length === 0) {
    suggestions.push({
      id: 'sup-ok',
      severity: 'success',
      title: 'Sin bloqueos críticos',
      message: 'El portafolio no presenta atrasos ni desviaciones. Mantén el ritmo y la verificación semanal.',
    })
  } else {
    suggestions.push({
      id: 'sup-plan',
      severity: 'info',
      title: 'Ruta de recuperación sugerida',
      message: '1) Prioriza tareas en ruta crítica. 2) Reasigna cuadrillas ociosas. 3) Renegocia compras con stock bajo. 4) Revisa el flujo con el asesor financiero.',
    })
  }


  return { risks, suggestions }
}