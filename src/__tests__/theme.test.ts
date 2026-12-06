import { describe, expect, it } from 'vitest'
import {
  DEFAULT_THEME,
  PALETTES,
  FONT_STACKS,
  FONT_SCALES,
  hexToRgb,
  luminance,
  shade,
  buildCustomPalette,
  resolvePalette,
} from '../theme/tokens'

describe('theme/tokens', () => {
  it('convierte hex a RGB (3 y 6 dígitos)', () => {
    expect(hexToRgb('#ffffff')).toEqual([255, 255, 255])
    expect(hexToRgb('#000')).toEqual([0, 0, 0])
    expect(hexToRgb('#e3a81c')).toEqual([227, 168, 28])
  })

  it('calcula luminancia y decide texto claro/oscuro', () => {
    expect(luminance([255, 255, 255])).toBeGreaterThan(0.9)
    expect(luminance([0, 0, 0])).toBeLessThan(0.05)
  })

  it('deriva variantes con shade', () => {
    expect(shade([100, 100, 100], 0.5)).toEqual([178, 178, 178])
    expect(shade([100, 100, 100], -0.5)).toEqual([50, 50, 50])
  })

  it('expone 4 paletas y 4 fuentes válidas', () => {
    expect(Object.keys(PALETTES)).toHaveLength(3)
    expect(Object.keys(FONT_STACKS)).toHaveLength(4)
    expect(FONT_SCALES.normal.rootPx).toBe(16)
  })

  it('construye una paleta personalizada con contraste coherente', () => {
    const dark = buildCustomPalette({ primary: '#e3a81c', accent: '#f0b429', base: '#101820' })
    expect(dark.isDark).toBe(true)
    expect(dark.colorText).toBe('#eef2f7')

    const light = buildCustomPalette({ primary: '#1e2a38', accent: '#c88808', base: '#f2f5f9' })
    expect(light.isDark).toBe(false)
    expect(light.colorText).toBe('#0f1720')
  })

  it('resolvePalette usa la paleta seleccionada o la personalizada', () => {
    expect(resolvePalette({ ...DEFAULT_THEME, palette: 'blueprint' }).id).toBe('blueprint')
    expect(resolvePalette({ ...DEFAULT_THEME, palette: 'custom' }).id).toBe('custom')
  })
})