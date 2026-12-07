/**
 * Asesor financiero local: analiza flujo de efectivo, gasto e ingresos por
 * proyecto y emite sugerencias accionables. No usa servicios externos.
 */
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, fieldText } from '../domain/records'
import type { Portfolio } from '../domain/project'
import { formatCurrency } from '../lib/format'
import type { Insight } from './types'

export interface CashFlowPoint {
  label: string
  income: number
  expense: number
}

export interface FinancialAdvice {
  income: number
  expense: number
  net: number
  available: number
  burnRate: number
  runwayMonths: number
  suggestions: Insight[]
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
  // Estimar meses cubiertos por los datos (mínimo 1, máximo 6)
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

export const financialAdvisor = (
  portfolio: Portfolio,
  invoices: ModuleRecord[],
  expenses: ModuleRecord[],
): FinancialAdvice => {
  const income = sum(invoices, 'amount')
  const expense = sum(expenses, 'amount')
  const net = income - expense
  const available = portfolio.summary.totalAvailable
  const monthlyBurnRate = computeMonthlyBurnRate(expenses)
  const burnRate = monthlyBurnRate > 0 ? monthlyBurnRate : (expense > 0 ? expense / 6 : 0)
  const runwayMonths = burnRate > 0 ? Math.round((available / burnRate) * 10) / 10 : 0
  const suggestions: Insight[] = []

  if (portfolio.summary.totalBudget === 0) {
    suggestions.push({
      id: 'fin-empty',
      severity: 'info',
      title: 'Sin datos financieros',
      message: 'Registra proyectos, gastos y facturas para activar el asesor financiero.',
    })
    return { income, expense, net, available, burnRate, runwayMonths, suggestions }
  }

  if (available < portfolio.summary.totalBudget * 0.15) {
    suggestions.push({
      id: 'fin-liquidity',
      severity: 'critical',
      title: 'Liquidez baja',
      message: `El disponible (${formatCurrency(available)}) es menor al 15% del presupuesto. Prioriza cobros y controla egresos.`,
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

  return { income, expense, net, available, burnRate, runwayMonths, suggestions }
}