/**
 * Punto de entrada del motor de inteligencia local.
 * Combina portafolio + asesor financiero + supervisor + historiador.
 * Todas las sugerencias son heurísticas locales (sin servicios externos).
 */
import type { ModuleRecord } from '../domain/records'
import { buildPortfolio, type Portfolio } from '../domain/project'
import { financialAdvisor, buildCashFlow, type FinancialAdvice, type CashFlowPoint } from './advisor'
import { supervisor, type SupervisorAdvice } from './supervisor'
import { historian } from './historian'
import type { Insight } from './types'

export interface Intelligence {
  portfolio: Portfolio
  advisor: FinancialAdvice
  cashFlow: CashFlowPoint[]
  supervisor: SupervisorAdvice
  lessons: Insight[]
}

export const buildIntelligence = (byModule: Record<string, ModuleRecord[]>): Intelligence => {
  const portfolio = buildPortfolio(byModule)
  const invoices = byModule.invoices ?? []
  const expenses = byModule.expenses ?? []
  const schedule = byModule.schedule ?? []
  return {
    portfolio,
    advisor: financialAdvisor(portfolio, invoices, expenses),
    cashFlow: buildCashFlow(invoices, expenses),
    supervisor: supervisor(portfolio, schedule),
    lessons: historian(portfolio),
  }
}

export type { Insight } from './types'
export { SEVERITY_LABEL } from './types'
export { estimateProject, type Estimate } from './estimator'