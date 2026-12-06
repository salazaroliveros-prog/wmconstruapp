/**
 * Historiador local: extrae lecciones de proyectos anteriores (sobrecostos,
 * desviaciones) para sugerir mejoras en los proyectos actuales.
 */
import type { Portfolio } from '../domain/project'
import { formatCurrency, formatPercent } from '../lib/format'
import type { Insight } from './types'

export const historian = (portfolio: Portfolio): Insight[] => {
  const lessons: Insight[] = []
  const { summary, projects } = portfolio

  if (summary.total === 0) {
    return [
      {
        id: 'hist-empty',
        severity: 'info',
        title: 'Sin historial aún',
        message: 'Al finalizar proyectos, el sistema comparará costos y detectará patrones para sugerir mejoras.',
      },
    ]
  }

  const overruns = projects.filter((project) => project.spent > project.budget && project.budget > 0)
  if (overruns.length > 0) {
    const worst = overruns.reduce((max, project) =>
      project.spent - project.budget > max.spent - max.budget ? project : max,
    )
    lessons.push({
      id: 'hist-overrun',
      severity: 'warning',
      title: 'Historial de sobrecostos',
      message: `${overruns.length} proyecto(s) superaron el presupuesto. El mayor: ${worst.name} (+${formatCurrency(worst.spent - worst.budget)}). Refuerza el control de cambios.`,
      project: worst.name,
    })
  }

  const completed = projects.filter((project) => project.stage === 'completed')
  if (completed.length > 0) {
    const avg = Math.round(completed.reduce((sum, project) => sum + project.executionRate, 0) / completed.length)
    lessons.push({
      id: 'hist-completed',
      severity: avg > 90 ? 'warning' : 'success',
      title: 'Promedio de finalizados',
      message: `${completed.length} proyecto(s) finalizado(s) con ${formatPercent(avg)} de ejecución promedio. ${avg > 90 ? 'Margen ajustado: revisa estimaciones.' : 'Margen saludable.'}`,
    })
  } else {
    lessons.push({
      id: 'hist-nocompleted',
      severity: 'info',
      title: 'Proyectos en curso',
      message: `Avance promedio del portafolio: ${formatPercent(summary.avgProgress)}. Aún no hay proyectos finalizados para comparar.`,
    })
  }

  if (summary.execution > 0) {
    lessons.push({
      id: 'hist-active',
      severity: 'info',
      title: 'Frentes activos',
      message: `${summary.execution} proyecto(s) en ejecución y ${summary.planning} en planificación. Reserva capacidad para los que inicien.`,
    })
  }

  return lessons
}