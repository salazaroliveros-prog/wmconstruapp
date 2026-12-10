import { describe, expect, it } from 'vitest'
import { calcularBalanceProyecto, validarMovimientoFinanciero, CATEGORIAS_GASTO, CATEGORIAS_INGRESO } from '../domain/finance/ledger'

describe('domain/finance/ledger', () => {
  it('calcula balance por proyecto con ingresos y gastos', () => {
    const movimientos = [
      { id: 'm1', proyecto_id: 'proy-01', tipo: 'INGRESO' as const, categoria: 'ANTICIPOS_Y_AVANCES_OBRA', monto: 50000, fecha: '2026-12-01' },
      { id: 'm2', proyecto_id: 'proy-01', tipo: 'INGRESO' as const, categoria: 'ANTICIPOS_Y_AVANCES_OBRA', monto: 30000, fecha: '2026-12-05' },
      { id: 'm3', proyecto_id: 'proy-01', tipo: 'GASTO' as const, categoria: 'MATERIALES', monto: 20000, fecha: '2026-12-02' },
      { id: 'm4', proyecto_id: 'proy-01', tipo: 'GASTO' as const, categoria: 'PLANILLAS_MANO_OBRA', monto: 15000, fecha: '2026-12-03' },
    ]

    const balance = calcularBalanceProyecto(movimientos)

    expect(balance.total_ingresos).toBe(80000)
    expect(balance.total_gastos).toBe(35000)
    expect(balance.balance_neto).toBe(45000)
    expect(balance.por_categoria['MATERIALES'].gastos).toBe(20000)
    expect(balance.por_categoria['PLANILLAS_MANO_OBRA'].gastos).toBe(15000)
    expect(balance.por_categoria['ANTICIPOS_Y_AVANCES_OBRA'].ingresos).toBe(80000)
    expect(balance.estado_ejecucion_porcentual).toBe(43.75) // 35000/80000 * 100
  })

  it('devuelve balance cero sin movimientos', () => {
    const balance = calcularBalanceProyecto([])
    expect(balance.total_ingresos).toBe(0)
    expect(balance.total_gastos).toBe(0)
    expect(balance.balance_neto).toBe(0)
  })

  it('valida movimiento financiero correcto', () => {
    const resultado = validarMovimientoFinanciero({
      proyecto_id: 'proy-01',
      tipo: 'GASTO',
      categoria: 'MATERIALES',
      concepto: 'Compra de cemento',
      fecha: '2026-12-01',
      monto: 100,
    })
    expect(resultado.valido).toBe(true)
    expect(resultado.errores).toHaveLength(0)
  })

  it('rechaza movimiento sin proyecto, monto cero o subcategoria faltante en subcontratos', () => {
    const r1 = validarMovimientoFinanciero({ tipo: 'GASTO', categoria: 'MATERIALES', concepto: 'x', fecha: '2026-12-01', monto: 100 })
    expect(r1.valido).toBe(false)
    expect(r1.errores).toContain('proyecto_id es requerido')

    const r2 = validarMovimientoFinanciero({ proyecto_id: 'p', tipo: 'GASTO', categoria: 'MATERIALES', concepto: 'x', fecha: '2026-12-01', monto: 0 })
    expect(r2.valido).toBe(false)
    expect(r2.errores).toContain('monto debe ser mayor a 0')

    const r3 = validarMovimientoFinanciero({ proyecto_id: 'p', tipo: 'GASTO', categoria: 'SUBCONTRATOS', concepto: 'x', fecha: '2026-12-01', monto: 100 })
    expect(r3.valido).toBe(false)
    expect(r3.errores.some((e) => e.includes('subcategoria es requerida'))).toBe(true)
  })

  it('expone las categorías de gasto e ingreso esperadas', () => {
    expect(CATEGORIAS_GASTO).toContain('MATERIALES')
    expect(CATEGORIAS_GASTO).toContain('PLANILLAS_MANO_OBRA')
    expect(CATEGORIAS_INGRESO).toContain('ANTICIPOS_Y_AVANCES_OBRA')
    expect(CATEGORIAS_INGRESO).toContain('DISENO')
  })
})