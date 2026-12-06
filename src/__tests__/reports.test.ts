import { describe, expect, it } from 'vitest'
import type { ModuleRecord } from '../domain/records'
import {
  buildBudgetDocument,
  buildExpenseReport,
  buildGenericDocument,
  buildIncomeReport,
} from '../domain/reports'
import { moduleForms } from '../routes/moduleCatalog'

const rec = (id: string, fields: Record<string, string>): ModuleRecord => ({
  id,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  fields,
})

describe('domain/reports', () => {
  it('construye presupuesto con resumen de renglones y totales', () => {
    const records = [
      rec('1', { concept: 'Cemento', unit: 'saco', quantity: '100', unitPrice: '50' }),
      rec('2', { concept: 'Arena', unit: 'm3', quantity: '20', unitPrice: '300' }),
    ]
    const doc = buildBudgetDocument(records)
    expect(doc.table.headers).toContain('Cantidad')
    expect(doc.table.rows).toHaveLength(2)
    // 100*50 + 20*300 = 5000 + 6000 = 11000
    expect(doc.summary.find((item) => item.label === 'Costo total')?.value).toMatch(/11/)
    expect(doc.totals[0].value).toMatch(/11/)
  })

  it('construye informe de gastos con total', () => {
    const records = [
      rec('1', { concept: 'Cemento', project: 'Torre', date: '2026-12-01', amount: '1000', status: 'Aprobado' }),
      rec('2', { concept: 'Flete', project: 'Sur', date: '2026-12-02', amount: '500', status: 'Pendiente' }),
    ]
    const doc = buildExpenseReport(records)
    expect(doc.summary[0].label).toBe('Total gastos')
    expect(doc.table.rows).toHaveLength(2)
  })

  it('construye informe de ingresos', () => {
    const records = [rec('1', { number: 'FEL-1', client: 'Cliente', issueDate: '2026-12-01', amount: '2000', status: 'Borrador' })]
    const doc = buildIncomeReport(records)
    expect(doc.title).toBe('Informe de ingresos')
    expect(doc.table.rows).toHaveLength(1)
  })

  it('construye documento genérico a partir del formulario', () => {
    const form = moduleForms.projects
    const records = [rec('1', { name: 'Torre', code: 'T-1', client: 'Muni', location: 'Z1', budget: '100000', progress: '30' })]
    const doc = buildGenericDocument(records, form, 'Portafolio')
    expect(doc.table.headers).toContain('Nombre del proyecto')
    expect(doc.table.rows[0]).toContain('Torre')
  })
})