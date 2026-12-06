import { describe, expect, it } from 'vitest'
import {
  toNumber,
  formatNumber,
  formatCurrency,
  formatPercent,
  formatRelative,
  initials,
  currentPeriodLabel,
} from '../lib/format'

describe('format', () => {
  it('convierte valores crudos a número de forma segura', () => {
    expect(toNumber('250000')).toBe(250000)
    expect(toNumber('1234.5')).toBe(1234.5)
    expect(toNumber('')).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber('abc')).toBe(0)
  })

  it('formatea moneda en GTQ', () => {
    expect(formatCurrency(250000)).toMatch(/Q/)
    expect(formatCurrency(250000)).toMatch(/250/)
  })

  it('formatea porcentajes y números', () => {
    expect(formatPercent(74)).toBe('74%')
    expect(formatNumber(1234567)).toMatch(/1/)
  })

  it('genera iniciales y periodo actual', () => {
    expect(initials('Hospital Central')).toBe('HC')
    expect(initials('')).toBe('•')
    expect(currentPeriodLabel(new Date('2026-12-06'))).toMatch(/2026/)
  })

  it('describe fechas relativas', () => {
    expect(formatRelative(new Date().toISOString())).toBe('ahora')
    expect(formatRelative('no-fecha')).toBe('—')
  })
})