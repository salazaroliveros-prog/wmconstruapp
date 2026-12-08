import { describe, expect, it } from 'vitest'
import type { ModuleRecord } from '../domain/records'
import { computeDashboardMetrics } from '../domain/metrics'

const rec = (id: string, fields: Record<string, string>, updatedAt = '2026-12-01T10:00:00.000Z'): ModuleRecord => ({
  id,
  createdAt: updatedAt,
  updatedAt,
  fields,
})

describe('domain/metrics', () => {
  it('calcula KPIs consolidados y actividad reciente', () => {
    const byModule = {
      projects: [
        rec('p1', { name: 'Torre Norte', progress: '40' }, '2026-12-05T10:00:00.000Z'),
        rec('p2', { name: 'Edificio Sur', progress: '60' }, '2026-12-04T10:00:00.000Z'),
      ],
      expenses: [rec('e1', { concept: 'Cemento', amount: '200000', status: 'Aprobado' })],
      budgets: [
        rec('b1', { project: 'Torre Norte', unitPrice: '1000000', quantity: '1', status: 'Aprobado' }),
        rec('b2', { project: 'Edificio Sur', unitPrice: '500000', quantity: '1', status: 'Aprobado' }),
      ],
      quotes: [
        rec('q1', { client: 'Cliente A', amount: '50000', status: 'Aprobada' }),
        rec('q2', { client: 'Cliente B', amount: '30000', status: 'Enviada' }),
      ],
      schedule: [
        rec('s1', { task: 'Cimentación', dueDate: '2020-01-01', status: 'Atrasado' }),
        rec('s2', { task: 'Acabados', dueDate: '2027-01-01', status: 'En curso' }),
      ],
      inventory: [rec('i1', { name: 'Varilla', quantity: '5', minimum: '10' })],
      staff: [rec('st1', { name: 'Juan', status: 'Activo' })],
    }

    const metrics = computeDashboardMetrics(byModule, { projects: 'Proyectos' })

    expect(metrics.hasProjects).toBe(true)
    expect(metrics.activeProjects).toBe(2)
    // totalBudget ahora viene de partidas APU aprobadas
    expect(metrics.totalBudget).toBe(1500000)
    expect(metrics.avgProgress).toBe(50)
    expect(metrics.quotes.total).toBe(2)
    expect(metrics.quotes.approved).toBe(1)
    expect(metrics.quotes.pending).toBe(1)
    expect(metrics.overdueTasks).toBe(1)
    expect(metrics.lowStockItems).toBe(1)
    expect(metrics.headcount).toBe(1)
    expect(metrics.recentActivity[0].title).toBe('Torre Norte')
    expect(metrics.recentActivity[0].moduleLabel).toBe('Proyectos')
  })

  it('devuelve estado vacío sin registros', () => {
    const metrics = computeDashboardMetrics({})
    expect(metrics.hasProjects).toBe(false)
    expect(metrics.hasBudget).toBe(false)
    expect(metrics.activeProjects).toBe(0)
    expect(metrics.recentActivity).toHaveLength(0)
  })
})