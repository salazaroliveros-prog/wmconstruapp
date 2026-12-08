/**
 * Punto de entrada del motor de inteligencia local.
 * Combina portafolio + asesor financiero + supervisor + historiador + precios de mercado.
 * Todas las sugerencias son heurísticas locales (sin servicios externos).
 */
import type { ModuleRecord } from '../domain/records'
import { buildPortfolio, type Portfolio } from '../domain/project'
import { financialAdvisor, buildCashFlow, type FinancialAdvice, type CashFlowPoint } from './advisor'
import { supervisor, type SupervisorAdvice } from './supervisor'
import { historian } from './historian'
import { buildMarketPrices, type MarketPriceDatabase, getMarketPriceInsights } from './marketPrices'
import type { Insight } from './types'

export interface Intelligence {
  portfolio: Portfolio
  advisor: FinancialAdvice
  cashFlow: CashFlowPoint[]
  supervisor: SupervisorAdvice
  lessons: Insight[]
  marketPrices: MarketPriceDatabase
}

export const buildIntelligence = (byModule: Record<string, ModuleRecord[]>): Intelligence => {
  const portfolio = buildPortfolio(byModule)
  const invoices = byModule.invoices ?? []
  const expenses = byModule.expenses ?? []
  const schedule = byModule.schedule ?? []
  const budgets = byModule.budgets ?? []
  const marketPrices = buildMarketPrices(byModule)
  const advisorResult = financialAdvisor(portfolio, invoices, expenses, budgets)
  return {
    portfolio,
    advisor: advisorResult,
    cashFlow: buildCashFlow(invoices, expenses),
    supervisor: supervisor(portfolio, schedule, advisorResult.projectEVM, budgets),
    lessons: historian(portfolio),
    marketPrices,
  }
}

export type { Insight } from './types'
export { SEVERITY_LABEL } from './types'
export { estimateProject, type Estimate } from './estimator'
export { buildMarketPrices, getMarketPriceInsights, suggestBudgetPrices, getMarketPrice, type MarketPriceDatabase, type MarketPriceStats } from './marketPrices'