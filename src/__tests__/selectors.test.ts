import { describe, expect, it } from 'vitest'
import type { ModuleRecord } from '../domain/records'
import { fieldNumber, recordStatus, recordTitle } from '../domain/records'
import { avgField, countByStatus, groupSumBy, sumField } from '../domain/selectors'

const rec = (id: string, fields: Record<string, string>, updatedAt = '2026-12-01T10:00:00.000Z'): ModuleRecord => ({
  id,
  createdAt: updatedAt,
  updatedAt,
  fields,
})

describe('domain/records', () => {
  it('lee campos tipados', () => {
    const r = rec('1', { name: 'Obra', budget: '250000', status: 'Activo' })
    expect(fieldNumber(r, 'budget')).toBe(250000)
    expect(fieldNumber(r, 'missing')).toBe(0)
    expect(recordStatus(r)).toBe('Activo')
    expect(recordTitle(r, 'name')).toBe('Obra')
    expect(recordTitle(r, undefined)).toBe('Registro')
    expect(recordTitle(rec('2', {}), 'name')).toBe('Sin nombre')
  })
})

describe('domain/selectors', () => {
  const records: ModuleRecord[] = [
    rec('1', { amount: '100', status: 'Aprobada', project: 'A' }),
    rec('2', { amount: '300', status: 'Enviada', project: 'A' }),
    rec('3', { amount: '500', status: 'Aprobada', project: 'B' }),
  ]

  it('suma y promedia campos', () => {
    expect(sumField(records, 'amount')).toBe(900)
    expect(avgField(records, 'amount')).toBe(300)
    expect(avgField([], 'amount')).toBe(0)
  })

  it('cuenta por estado y agrupa sumas', () => {
    expect(countByStatus(records, 'Aprobada')).toBe(2)
    expect(countByStatus(records, 'aprobada')).toBe(2)
    expect(groupSumBy(records, 'project', 'amount')).toEqual({ A: 400, B: 500 })
  })
})