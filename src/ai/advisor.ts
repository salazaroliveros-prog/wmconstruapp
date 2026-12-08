/**
 * Asesor financiero local: analiza flujo de efectivo, gasto e ingresos por
 * proyecto y emite sugerencias accionables. No usa servicios externos.
 * Incluye análisis EVM (Valor Ganado) por proyecto y portafolio.
 */
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, fieldText } from '../domain/records'
import type { Portfolio, ProjectView } from '../domain/project'
import { formatCurrency, formatPercent } from '../lib/format'
import type { Insight } from './types'

export interface CashFlowPoint {
  label: string
  income: number
  expense: number
}

export interface ProjectEVM {
  projectId: string
  projectName: string
  /** Valor Planificado (PV) - presupuesto autorizado para trabajo planificado */
  plannedValue: number
  /** Valor Ganado (EV) - presupuesto autorizado para trabajo realizado */
  earnedValue: number
  /** Costo Real (AC) - costo incurrido para trabajo realizado */
  actualCost: number
  /** Varianza de Costo (CV = EV - AC) */
  costVariance: number
  /** Varianza de Programa (SV = EV - PV) */
  scheduleVariance: number
  /** Índice de Desempeño de Costos (CPI = EV / AC) */
  costPerformanceIndex: number
  /** Índice de Desempeño de Programa (SPI = EV / PV) */
  schedulePerformanceIndex: number
  /** Estimación al Completar (EAC = BAC / CPI) */
  estimateAtCompletion: number
  /** Estimación para Completar (ETC = EAC - AC) */
  estimateToComplete: number
  /** Varianza al Completar (VAC = BAC - EAC) */
  varianceAtCompletion: number
  /** Estado: 'on-track' | 'cost-overrun' | 'schedule-delay' | 'critical' */
  status: 'on-track' | 'cost-overrun' | 'schedule-delay' | 'critical'
}

export interface FinancialAdvice {
  income: number
  expense: number
  net: number
  available: number
  burnRate: number
  runwayMonths: number
  suggestions: Insight[]
  /** Análisis EVM por proyecto */
  projectEVM: ProjectEVM[]
  /** Resumen EVM de portafolio */
  portfolioEVM: {
    totalBAC: number // Budget at Completion
    totalEAC: number // Estimate at Completion
    totalVAC: number // Variance at Completion
    avgCPI: number
    avgSPI: number
    projectsAtRisk: number
  }
}

const sum = (records: ModuleRecord[], key: string): number =>
  records.reduce((total, record) => total + fieldNumber(record, key), 0)

/** Calcula la tasa de quema mensual promedio basada en los últimos 6 meses de gastos. */
const computeMonthlyBurnRate = (expenses: ModuleRecord[]): number => {
  const now = Date.now()
  const sixMonthsAgo = now - 180 * 24 * 60 * 60 * 1000
  const recentExpenses = expenses.filter((record) => {
    const raw = fieldText(record, 'date')
    const time = new Date(raw).getTime()
    return !Number.isNaN(time) && time >= sixMonthsAgo
  })
  if (recentExpenses.length === 0) return 0
  const total = recentExpenses.reduce((sum, record) => sum + fieldNumber(record, 'amount'), 0)
  const dates = recentExpenses.map((r) => new Date(fieldText(r, 'date')).getTime()).filter((t) => !Number.isNaN(t))
  if (dates.length === 0) return total
  const monthSpan = Math.max(1, Math.min(6, (Math.max(...dates) - Math.min(...dates)) / (30 * 24 * 60 * 60 * 1000) + 1))
  return total / monthSpan
}

/** Agrupa ingresos (FEL) y gastos por mes (YYYY-MM) para el gráfico de flujo. */
export const buildCashFlow = (invoices: ModuleRecord[], expenses: ModuleRecord[]): CashFlowPoint[] => {
  const buckets = new Map<string, CashFlowPoint>()
  const add = (record: ModuleRecord, kind: 'income' | 'expense') => {
    const raw = fieldText(record, kind === 'income' ? 'issueDate' : 'date')
    const month = /^\d{4}-\d{2}/.test(raw) ? raw.slice(0, 7) : 'sin-fecha'
    const point = buckets.get(month) ?? { label: month, income: 0, expense: 0 }
    point[kind] += fieldNumber(record, 'amount')
    buckets.set(month, point)
  }
  invoices.forEach((record) => add(record, 'income'))
  expenses.forEach((record) => add(record, 'expense'))
  return [...buckets.values()].sort((a, b) => a.label.localeCompare(b.label))
}

/** Calcula EVM para un proyecto individual. */
const computeProjectEVM = (project: ProjectView, budgets: ModuleRecord[], expenses: ModuleRecord[]): ProjectEVM => {
  const bac = project.budget // Budget at Completion = presupuesto total aprobado
  const ev = project.spent * (project.progress / 100) // Valor Ganado = %avance * presupuesto (aprox)
  const ac = project.spent // Costo Real = gasto real incurrido
  const pv = bac * (project.progress / 100) // Valor Planificado (aprox igual a EV si avance = planificado)

  // Ajuste: PV basado en cronograma si hay datos de schedule
  // Por simplicidad usamos progreso como proxy

  const cv = ev - ac // Varianza de Costo
  const sv = ev - pv // Varianza de Programa
  const cpi = ac > 0 ? ev / ac : 1 // Índice Desempeño Costos
  const spi = pv > 0 ? ev / pv : 1 // Índice Desempeño Programa
  const eac = cpi > 0 ? bac / cpi : bac // Estimación al Completar
  const etc = Math.max(eac - ac, 0) // Estimación para Completar
  const vac = bac - eac // Varianza al Completar

  let status: ProjectEVM['status'] = 'on-track'
  if (cpi < 0.9 && spi < 0.9) status = 'critical'
  else if (cpi < 0.9) status = 'cost-overrun'
  else if (spi < 0.9) status = 'schedule-delay'

  return {
    projectId: project.id,
    projectName: project.name,
    plannedValue: Math.round(pv * 100) / 100,
    earnedValue: Math.round(ev * 100) / 100,
    actualCost: Math.round(ac * 100) / 100,
    costVariance: Math.round(cv * 100) / 100,
    scheduleVariance: Math.round(sv * 100) / 100,
    costPerformanceIndex: Math.round(cpi * 100) / 100,
    schedulePerformanceIndex: Math.round(spi * 100) / 100,
    estimateAtCompletion: Math.round(eac * 100) / 100,
    estimateToComplete: Math.round(etc * 100) / 100,
    varianceAtCompletion: Math.round(vac * 100) / 100,
    status,
  }
}

export const financialAdvisor = (
  portfolio: Portfolio,
  invoices: ModuleRecord[],
  expenses: ModuleRecord[],
  budgets: ModuleRecord[] = [],
): FinancialAdvice => {
  const income = sum(invoices, 'amount')
  const expense = sum(expenses, 'amount')
  const net = income - expense
  const available = portfolio.summary.totalAvailable
  const monthlyBurnRate = computeMonthlyBurnRate(expenses)
  const burnRate = monthlyBurnRate > 0 ? monthlyBurnRate : (expense > 0 ? expense / 6 : 0)
  const runwayMonths = burnRate > 0 ? Math.round((available / burnRate) * 10) / 10 : 0
  const suggestions: Insight[] = []

  // EVM por proyecto
  const projectEVM = portfolio.projects.map((project) => computeProjectEVM(project, budgets, expenses))

  // Resumen EVM portafolio
  const totalBAC = projectEVM.reduce((sum, p) => sum + p.plannedValue, 0) // Approximation
  const totalEAC = projectEVM.reduce((sum, p) => sum + p.estimateAtCompletion, 0)
  const totalVAC = projectEVM.reduce((sum, p) => sum + p.varianceAtCompletion, 0)
  const avgCPI = projectEVM.length > 0 ? projectEVM.reduce((sum, p) => sum + p.costPerformanceIndex, 0) / projectEVM.length : 1
  const avgSPI = projectEVM.length > 0 ? projectEVM.reduce((sum, p) => sum + p.schedulePerformanceIndex, 0) / projectEVM.length : 1
  const projectsAtRisk = projectEVM.filter((p) => p.status !== 'on-track').length

  if (portfolio.summary.totalBudget === 0) {
    suggestions.push({
      id: 'fin-empty',
      severity: 'info',
      title: 'Sin datos financieros',
      message: 'Registra proyectos, partidas APU aprobadas, gastos y facturas para activar el asesor financiero.',
    })
    return { income, expense, net, available, burnRate, runwayMonths, suggestions, projectEVM, portfolioEVM: { totalBAC: 0, totalEAC: 0, totalVAC: 0, avgCPI: 1, avgSPI: 1, projectsAtRisk: 0 } }
  }

  // Alertas de portafolio
  if (available < portfolio.summary.totalBudget * 0.15) {
    suggestions.push({
      id: 'fin-liquidity',
      severity: 'critical',
      title: 'Liquidez baja',
      message: `El disponible (${formatCurrency(available)}) es menor al 15% del presupuesto total. Prioriza cobros y controla egresos.`,
    })
  }
  if (expense > income && income > 0) {
    suggestions.push({
      id: 'fin-burn',
      severity: 'warning',
      title: 'Gastos superan ingresos',
      message: `Los gastos (${formatCurrency(expense)}) exceden los ingresos (${formatCurrency(income)}) en ${formatCurrency(expense - income)}.`,
    })
  }
  if (net > 0) {
    suggestions.push({
      id: 'fin-positive',
      severity: 'success',
      title: 'Flujo de efectivo positivo',
      message: `Ingresos netos de ${formatCurrency(net)}. Considera reinvertir en los proyectos en ejecución.`,
    })
  }

  // Alertas EVM por proyecto
  projectEVM.forEach((evm) => {
    if (evm.status === 'critical') {
      suggestions.push({
        id: `evm-critical-${evm.projectId}`,
        severity: 'critical',
        title: `Crítico: ${evm.projectName}`,
        message: `CPI: ${evm.costPerformanceIndex} | SPI: ${evm.schedulePerformanceIndex}. Sobrecosto: ${formatCurrency(Math.abs(evm.costVariance))}, Atraso: ${formatCurrency(Math.abs(evm.scheduleVariance))}. EAC: ${formatCurrency(evm.estimateAtCompletion)} (VAC: ${formatCurrency(evm.varianceAtCompletion)}).`,
        project: evm.projectName,
      })
    } else if (evm.status === 'cost-overrun') {
      suggestions.push({
        id: `evm-cost-${evm.projectId}`,
        severity: 'warning',
        title: `Sobrecosto en ${evm.projectName}`,
        message: `CPI: ${evm.costPerformanceIndex}. Costo real supera al ganado en ${formatCurrency(Math.abs(evm.costVariance))}. Proyectado final: ${formatCurrency(evm.estimateAtCompletion)}.`,
        project: evm.projectName,
      })
    } else if (evm.status === 'schedule-delay') {
      suggestions.push({
        id: `evm-sched-${evm.projectId}`,
        severity: 'warning',
        title: `Atraso en ${evm.projectName}`,
        message: `SPI: ${evm.schedulePerformanceIndex}. Valor ganado por debajo del planificado en ${formatCurrency(Math.abs(evm.scheduleVariance))}.`,
        project: evm.projectName,
      })
    }
  })

  // Proyectos con margen ajustado (ejecución > 85%)
  portfolio.projects
    .filter((project) => project.stage === 'execution' && project.executionRate >= 85)
    .slice(0, 3)
    .forEach((project) => {
      suggestions.push({
        id: `fin-${project.id}`,
        severity: 'warning',
        title: `Margen ajustado en ${project.name}`,
        message: `Ejecución al ${Math.round(project.executionRate)}% del presupuesto. Disponible: ${formatCurrency(project.available)}.`,
        project: project.name,
      })
    })

  return {
    income,
    expense,
    net,
    available,
    burnRate,
    runwayMonths,
    suggestions,
    projectEVM,
    portfolioEVM: {
      totalBAC: Math.round(totalBAC * 100) / 100,
      totalEAC: Math.round(totalEAC * 100) / 100,
      totalVAC: Math.round(totalVAC * 100) / 100,
      avgCPI: Math.round(avgCPI * 100) / 100,
      avgSPI: Math.round(avgSPI * 100) / 100,
      projectsAtRisk,
    },
  }
}