import { describe, it, expect } from 'vitest'
import { buildPortfolio, deriveStage, STAGES } from '../domain/project'
import type { ModuleRecord } from '../domain/records'

const record = (id: string, fields: Record<string, string>): ModuleRecord => ({
  id,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  fields,
})

describe('domain/project - portafolio', () => {
  it('deriva la etapa por avance cuando no hay stage explícito', () => {
    expect(deriveStage(record('a', { name: 'A', progress: '0' }))).toBe('planning')
    expect(deriveStage(record('b', { name: 'B', progress: '40' }))).toBe('execution')
    expect(deriveStage(record('c', { name: 'C', progress: '100' }))).toBe('completed')
  })

  it('respeta la etapa explícita del formulario', () => {
    expect(deriveStage(record('d', { name: 'D', stage: 'Pausado', progress: '10' }))).toBe('paused')
    expect(deriveStage(record('e', { name: 'E', stage: 'En ejecución' }))).toBe('execution')
  })

  it('construye el portafolio con totales y gasto por proyecto', () => {
    const byModule = {
      projects: [
        record('p1', { name: 'Hospital', code: 'HC-1', progress: '35', stage: 'En ejecución', department: 'Guatemala' }),
        record('p2', { name: 'Escuela', code: 'ES-1', progress: '100', department: 'Quetzaltenango' }),
      ],
      expenses: [record('e1', { project: 'Hospital', amount: '50000', date: '2026-02-01' })],
      budgets: [
        record('b1', { project: 'Hospital', unitPrice: '20000', quantity: '1', status: 'Aprobado' }),
        record('b2', { project: 'Escuela', unitPrice: '100000', quantity: '1', status: 'Aprobado' }),
      ],
    }
    const { projects, summary } = buildPortfolio(byModule)

    expect(projects).toHaveLength(2)
    expect(summary.total).toBe(2)
    expect(summary.execution).toBe(1)
    expect(summary.completed).toBe(1)
    // totalBudget ahora viene de partidas APU aprobadas: 20000 + 100000 = 120000
    expect(summary.totalBudget).toBe(120000)
    // spent: 50000 (expense) + 0 (no APU ejecutadas) = 50000
    expect(summary.totalSpent).toBe(50000)
    expect(summary.totalAvailable).toBe(70000)

    const hospital = projects.find((project) => project.id === 'p1')
    // Hospital: budget=20000, spent=50000 (expense), available=0
    expect(hospital?.budget).toBe(20000)
    expect(hospital?.spent).toBe(50000)
    expect(hospital?.available).toBe(0)
    expect(hospital?.stageMeta.label).toBe(STAGES.execution.label)
  })

  it('devuelve un portafolio vacío sin proyectos', () => {
    const { projects, summary } = buildPortfolio({})
    expect(projects).toHaveLength(0)
    expect(summary.total).toBe(0)
    expect(summary.avgProgress).toBe(0)
  })
})