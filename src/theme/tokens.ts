/**
 * Tokens de diseño del sistema Glassmorphism "Cristal Esmerilado".
 * Paletas adaptadas al sector construcción, familias tipográficas intercambiables,
 * escalas de texto y presets de desenfoque. Todo se expone como variables CSS
 * que ThemeContext aplica en :root en tiempo real.
 */

export type PaletteId = 'steel' | 'blueprint' | 'light' | 'custom'
export type FontId = 'inter' | 'roboto' | 'mono' | 'system'
export type FontScale = 'compact' | 'normal' | 'large'

export interface CustomColors {
  /** Color primario (hex). */
  primary: string
  /** Color de acento (hex). */
  accent: string
  /** Tinte base del cristal (hex). */
  base: string
}

export interface ThemeConfig {
  palette: PaletteId
  custom: CustomColors
  /** Desenfoque en px (0–30). */
  blur: number
  /** Opacidad del cristal (canal alfa 0.10–0.90). */
  glassAlpha: number
  /** Brillo de bordes especulares (0–100). */
  borderBrightness: number
  font: FontId
  fontScale: FontScale
  /** Reflejos especulares (bordes luminosos). */
  specular: boolean
  /** Textura de ruido sutil. */
  noise: boolean
  /** Sombras dinámicas de elevación. */
  shadows: boolean
  /** Animaciones fluidas. */
  animations: boolean
  /** Modo alto contraste (exterior / luz solar). */
  highContrast: boolean
  /** Modo rendimiento (reduce blur y animaciones). */
  performance: boolean
}

export const DEFAULT_THEME: ThemeConfig = {
  palette: 'steel',
  custom: { primary: '#e3a81c', accent: '#f0b429', base: '#1c2634' },
  blur: 16,
  glassAlpha: 0.55,
  borderBrightness: 60,
  font: 'inter',
  fontScale: 'normal',
  specular: true,
  noise: true,
  shadows: true,
  animations: true,
  highContrast: false,
  performance: false,
}

export interface PaletteTokens {
  id: PaletteId
  label: string
  description: string
  isDark: boolean
  /** Fondo de la app (valor shorthand de `background`). */
  appBg: string
  colorBg: string
  colorText: string
  colorTextMuted: string
  colorPrimary: string
  colorPrimaryHover: string
  colorPrimarySoft: string
  colorAccent: string
  colorAccentStrong: string
  colorAccentSoft: string
  colorOnAccent: string
  colorSuccess: string
  colorWarning: string
  colorDanger: string
  colorDangerSoft: string
  colorBorder: string
  /** Tinte RGB del cristal "r, g, b". */
  glassBase: string
  /** Base RGB de los bordes "r, g, b". */
  borderBase: string
}

export const PALETTES: Record<Exclude<PaletteId, 'custom'>, PaletteTokens> = {
  steel: {
    id: 'steel',
    label: 'Acero y Concreto',
    description: 'Dark industrial · azul pizarra + ámbar seguridad',
    isDark: true,
    appBg:
      'radial-gradient(1000px 560px at 10% -10%, rgba(227, 168, 28, 0.16), transparent 60%), radial-gradient(900px 620px at 110% 0%, rgba(42, 58, 77, 0.5), transparent 60%), linear-gradient(135deg, #0b1016 0%, #0e1620 50%, #0a0e13 100%)',
    colorBg: '#0b1016',
    colorText: '#eef2f7',
    colorTextMuted: '#9fadc0',
    colorPrimary: '#e3a81c',
    colorPrimaryHover: '#f0b429',
    colorPrimarySoft: 'rgba(227, 168, 28, 0.18)',
    colorAccent: '#f0b429',
    colorAccentStrong: '#e3a81c',
    colorAccentSoft: 'rgba(240, 180, 41, 0.18)',
    colorOnAccent: '#1e2a38',
    colorSuccess: '#3ecf8e',
    colorWarning: '#f0b429',
    colorDanger: '#ff7a86',
    colorDangerSoft: 'rgba(255, 122, 134, 0.14)',
    colorBorder: 'rgba(255, 255, 255, 0.1)',
    glassBase: '28, 38, 52',
    borderBase: '255, 255, 255',
  },
  blueprint: {
    id: 'blueprint',
    label: 'Plano Arquitectónico',
    description: 'Blueprint dark · azul cobalto + líneas cian',
    isDark: true,
    appBg:
      'radial-gradient(1000px 620px at 8% -12%, rgba(34, 211, 238, 0.16), transparent 58%), radial-gradient(900px 620px at 108% 0%, rgba(37, 99, 235, 0.4), transparent 60%), linear-gradient(135deg, #04122a 0%, #0a2a5a 52%, #061a3a 100%)',
    colorBg: '#061a3a',
    colorText: '#eaf2ff',
    colorTextMuted: '#9fc0e8',
    colorPrimary: '#38bdf8',
    colorPrimaryHover: '#7dd3fc',
    colorPrimarySoft: 'rgba(56, 189, 248, 0.18)',
    colorAccent: '#22d3ee',
    colorAccentStrong: '#06b6d4',
    colorAccentSoft: 'rgba(34, 211, 238, 0.18)',
    colorOnAccent: '#04122a',
    colorSuccess: '#34d399',
    colorWarning: '#fbbf24',
    colorDanger: '#fb7185',
    colorDangerSoft: 'rgba(251, 113, 133, 0.16)',
    colorBorder: 'rgba(186, 230, 253, 0.14)',
    glassBase: '10, 30, 64',
    borderBase: '186, 230, 253',
  },
  light: {
    id: 'light',
    label: 'Luz de Obra',
    description: 'Light alto contraste · legible bajo sol directo',
    isDark: false,
    appBg:
      'radial-gradient(1100px 620px at 12% -8%, rgba(227, 168, 28, 0.2), transparent 60%), radial-gradient(900px 560px at 108% 4%, rgba(30, 42, 56, 0.12), transparent 62%), linear-gradient(135deg, #f4f7fb 0%, #eef1f6 48%, #e6ecf3 100%)',
    colorBg: '#eef1f6',
    colorText: '#0f1720',
    colorTextMuted: '#47525f',
    colorPrimary: '#1e2a38',
    colorPrimaryHover: '#2a3a4d',
    colorPrimarySoft: 'rgba(200, 136, 8, 0.16)',
    colorAccent: '#c88808',
    colorAccentStrong: '#a86f00',
    colorAccentSoft: 'rgba(200, 136, 8, 0.16)',
    colorOnAccent: '#ffffff',
    colorSuccess: '#0f8a4d',
    colorWarning: '#b26a00',
    colorDanger: '#c62f45',
    colorDangerSoft: 'rgba(198, 47, 69, 0.12)',
    colorBorder: 'rgba(30, 42, 56, 0.14)',
    glassBase: '255, 255, 255',
    borderBase: '30, 42, 56',
  },
}

export const FONT_STACKS: Record<FontId, { label: string; stack: string; monoStack: string }> = {
  inter: {
    label: 'Inter / Plus Jakarta Sans',
    stack: '"Inter Variable", "Plus Jakarta Sans Variable", "Segoe UI", system-ui, sans-serif',
    monoStack: '"JetBrains Mono Variable", ui-monospace, monospace',
  },
  roboto: {
    label: 'Roboto / DIN',
    stack: '"Roboto", "DIN Alternate", "Segoe UI", sans-serif',
    monoStack: '"Roboto", ui-monospace, monospace',
  },
  mono: {
    label: 'JetBrains Mono / Space Mono',
    stack: '"JetBrains Mono Variable", "Space Mono", ui-monospace, monospace',
    monoStack: '"JetBrains Mono Variable", "Space Mono", ui-monospace, monospace',
  },
  system: {
    label: 'System Default',
    stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    monoStack: 'ui-monospace, "SF Mono", Menlo, monospace',
  },
}

export const FONT_SCALES: Record<FontScale, { label: string; rootPx: number }> = {
  compact: { label: 'Compacto', rootPx: 14 },
  normal: { label: 'Normal', rootPx: 16 },
  large: { label: 'Grande', rootPx: 18 },
}

export const BLUR_PRESETS = [
  { label: 'Ninguno', value: 0 },
  { label: 'Sutil', value: 8 },
  { label: 'Medio', value: 16 },
  { label: 'Intenso', value: 24 },
] as const

/* ----------------------------- Utilidades de color ----------------------------- */

export const hexToRgb = (hex: string): [number, number, number] => {
  let h = hex.replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const int = parseInt(h || '000000', 16)
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
}

export const rgbString = (rgb: [number, number, number]): string => rgb.join(', ')

/** Luminancia relativa aproximada (0–1) para decidir texto claro/oscuro. */
export const luminance = (rgb: [number, number, number]): number => {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Mezcla un color base con negro/blanco para derivar variantes. */
export const shade = (rgb: [number, number, number], amount: number): [number, number, number] => {
  const target = amount < 0 ? 0 : 255
  const t = Math.abs(amount)
  return rgb.map((v) => Math.round(v + (target - v) * t)) as [number, number, number]
}

/** Construye tokens de paleta a partir de colores personalizados. */
export const buildCustomPalette = (custom: CustomColors): PaletteTokens => {
  const base = hexToRgb(custom.base)
  const primary = hexToRgb(custom.primary)
  const accent = hexToRgb(custom.accent)
  const isDark = luminance(base) < 0.5
  const text = isDark ? '#eef2f7' : '#0f1720'
  const textMuted = isDark ? '#a7b4c6' : '#4a5560'
  const onAccent = luminance(accent) > 0.6 ? '#10161f' : '#ffffff'
  return {
    id: 'custom',
    label: 'Personalizado',
    description: 'Tinte y acentos libres',
    isDark,
    appBg: `radial-gradient(1000px 560px at 10% -10%, ${custom.accent}22, transparent 60%), linear-gradient(135deg, ${custom.base} 0%, ${rgbString(shade(base, isDark ? 0.08 : -0.05))} 100%)`,
    colorBg: custom.base,
    colorText: text,
    colorTextMuted: textMuted,
    colorPrimary: custom.primary,
    colorPrimaryHover: rgbString(shade(primary, 0.12)),
    colorPrimarySoft: `rgba(${rgbString(primary)}, 0.18)`,
    colorAccent: custom.accent,
    colorAccentStrong: rgbString(shade(accent, -0.15)),
    colorAccentSoft: `rgba(${rgbString(accent)}, 0.18)`,
    colorOnAccent: onAccent,
    colorSuccess: '#2fbf7f',
    colorWarning: '#f0b429',
    colorDanger: '#ff6b7a',
    colorDangerSoft: 'rgba(255, 107, 122, 0.16)',
    colorBorder: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(20, 30, 44, 0.14)',
    glassBase: rgbString(base),
    borderBase: isDark ? '255, 255, 255' : '20, 30, 44',
  }
}

export const resolvePalette = (config: ThemeConfig): PaletteTokens =>
  config.palette === 'custom' ? buildCustomPalette(config.custom) : PALETTES[config.palette]