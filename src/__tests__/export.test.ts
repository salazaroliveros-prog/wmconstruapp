import { describe, expect, it } from 'vitest'
import { toCsv, sanitizeFilename } from '../lib/export'

describe('lib/export', () => {
  it('serializa CSV con escape de comillas, comas y saltos', () => {
    const csv = toCsv(['A', 'B'], [['x', 'y'], ['a,b', 'he said "hi"']])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('A;B')
    expect(lines[1]).toBe('x;y')
    expect(lines[2]).toBe('"a,b";"he said ""hi"""')
  })

  it('genera nombres de archivo seguros', () => {
    expect(sanitizeFilename('Informe de Gastos / 2026')).toBe('informe-de-gastos-2026')
    expect(sanitizeFilename('ñandú')).toBe('nandu')
    expect(sanitizeFilename('***')).toBe('documento')
  })
})