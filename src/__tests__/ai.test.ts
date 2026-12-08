import { describe, it, expect } from 'vitest'
import { buildIntelligence } from '../ai'
import { estimateProject } from '../ai/estimator'
import { buildCashFlow, financialAdvisor } from '../ai/advisor'
import { buildPortfolio } from '../domain/project'
import type { ModuleRecord } from '../domain/records'

const record = (id: string, fields: Record<string, string>): ModuleRecord => ({
  id,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  fields,
})

describe('ai/estimator - presupuesto por m² y departamento', () => {
  it('escala materiales y mano de obra por área', () => {
    const small = estimateProject('Guatemala', 100)
    const large = estimateProject('Guatemala', 200)
    expect(large.material).toBe(small.material * 2)
    expect(large.total).toBe(small.material * 2 + small.labor * 2)
  })

  it('devuelve costo por m² y renglones desglosados', () => {
    const estimate = estimateProject('Quetzaltenango', 120)
    expect(estimate.perM2).toBe(estimate.materialPerM2 + estimate.laborPerM2)
    expect(estimate.rows.length).toBeGreaterThan(0)
    const totalRows = estimate.rows.reduce((sum, row) => sum + row.total, 0)
    expect(totalRows).toBe(estimate.total)
  })

  it('maneja área inválida sin romper', () => {
    const estimate = estimateProject('Guatemala', Number.NaN)
    expect(estimate.area).toBe(0)
    expect(estimate.total).toBe(0)
  })

  it('usa Guatemala por defecto ante departamento desconocido', () => {
    const estimate = estimateProject('Narnia', 50)
    expect(estimate.department).toBe('Guatemala')
  })
})

describe('ai/advisor - flujo de efectivo y sugerencias', () => {
  it('agrupa ingresos y gastos por mes', () => {
    const flow = buildCashFlow(
      [record('i1', { amount: '1000', issueDate: '2026-03-05' })],
      [record('e1', { amount: '400', date: '2026-03-10' })],
    )
    expect(flow).toHaveLength(1)
    expect(flow[0].income).toBe(1000)
    expect(flow[0].expense).toBe(400)
  })

  it('advierte liquidez baja', () => {
    const portfolio = buildPortfolio({
      projects: [record('p1', { name: 'A', budget: '100000', progress: '10' })],
      expenses: [record('e1', { project: 'A', amount: '95000' })],
      budgets: [record('b1', { project: 'A', unitPrice: '100000', quantity: '1', status: 'Aprobado' })],
    })
    const advice = financialAdvisor(portfolio, [], [], portfolio.budgets ?? [])
    expect(advice.suggestions.some((item) => item.severity === 'critical')).toBe(true)
  })
})

describe('ai/index - buildIntelligence', () => {
  it('combina portafolio, asesor, flujo, supervisor e historial', () => {
    const intelligence = buildIntelligence({
      projects: [record('p1', { name: 'A', budget: '100000', progress: '50', dueDate: '2020-01-01' })],
      schedule: [record('s1', { task: 'Cimentación', dueDate: '2020-01-01', status: 'Pendiente' })],
    })
    expect(intelligence.portfolio.summary.total).toBe(1)
    expect(intelligence.advisor).toBeDefined()
    expect(Array.isArray(intelligence.cashFlow)).toBe(true)
    expect(intelligence.supervisor.risks.length).toBeGreaterThan(0)
    expect(intelligence.lessons.length).toBeGreaterThan(0)
  })
})