import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  DEFAULT_THEME,
  FONT_SCALES,
  FONT_STACKS,
  resolvePalette,
  type CustomColors,
  type FontId,
  type FontScale,
  type PaletteId,
  type ThemeConfig,
} from './tokens'

const STORAGE_KEY = 'wmconstruapp-theme-v1'

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

const rgba = (base: string, alpha: number): string => `rgba(${base}, ${alpha})`

/** Fusiona el config persistido con los valores por defecto (merge profundo de custom). */
const mergeConfig = (raw: unknown): ThemeConfig => {
  if (!raw || typeof raw !== 'object') return DEFAULT_THEME
  const value = raw as Partial<ThemeConfig>
  return {
    ...DEFAULT_THEME,
    ...value,
    custom: { ...DEFAULT_THEME.custom, ...(value.custom ?? {}) },
  }
}

const loadConfig = (): ThemeConfig => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? mergeConfig(JSON.parse(stored)) : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

interface ThemeContextValue {
  config: ThemeConfig
  setConfig: (patch: Partial<ThemeConfig>) => void
  setPalette: (palette: PaletteId) => void
  setCustom: (patch: Partial<CustomColors>) => void
  setFont: (font: FontId) => void
  setFontScale: (scale: FontScale) => void
  toggle: (key: 'specular' | 'noise' | 'shadows' | 'animations' | 'highContrast' | 'performance') => void
  reset: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** Aplica el config como variables CSS y atributos `data-*` en :root. */
const applyTheme = (config: ThemeConfig): void => {
  const root = document.documentElement
  const palette = resolvePalette(config)
  const alpha = clamp(config.glassAlpha, 0.1, 0.9)
  const strongAlpha = clamp(alpha + 0.18, 0, 0.96)
  const borderAlpha = 0.12 + (clamp(config.borderBrightness, 0, 100) / 100) * 0.55
  const effectiveBlur = config.performance ? Math.min(config.blur, 4) : config.blur
  const specularAlpha = palette.isDark ? 0.18 : 0.7

  const set = (name: string, value: string) => root.style.setProperty(name, value)

  // Paleta
  set('--app-bg', palette.appBg)
  set('--color-bg', palette.colorBg)
  set('--color-text', palette.colorText)
  set('--color-text-muted', palette.colorTextMuted)
  set('--color-primary', palette.colorPrimary)
  set('--color-primary-hover', palette.colorPrimaryHover)
  set('--color-primary-soft', palette.colorPrimarySoft)
  set('--color-accent', palette.colorAccent)
  set('--color-accent-strong', palette.colorAccentStrong)
  set('--color-accent-soft', palette.colorAccentSoft)
  set('--color-on-accent', palette.colorOnAccent)
  set('--color-success', palette.colorSuccess)
  set('--color-warning', palette.colorWarning)
  set('--color-danger', palette.colorDanger)
  set('--color-danger-soft', palette.colorDangerSoft)
  set('--color-border', palette.colorBorder)

  // Vidrio
  set('--glass-bg', rgba(palette.glassBase, alpha))
  set('--glass-bg-strong', rgba(palette.glassBase, strongAlpha))
  set('--glass-border', rgba(palette.borderBase, borderAlpha))
  set('--glass-blur', `${effectiveBlur}px`)
  set('--glass-highlight', config.specular ? `inset 0 1px 0 rgba(255, 255, 255, ${specularAlpha})` : 'none')
  set('--noise-opacity', config.noise ? '0.05' : '0')

  // Sombras
  if (config.shadows) {
    set('--shadow-sm', palette.isDark
      ? '0 1px 2px rgba(0, 0, 0, 0.3), 0 10px 28px rgba(0, 0, 0, 0.28)'
      : '0 1px 2px rgba(16, 24, 34, 0.05), 0 8px 24px rgba(16, 24, 34, 0.07)')
    set('--shadow-md', palette.isDark
      ? '0 22px 56px rgba(0, 0, 0, 0.5)'
      : '0 18px 48px rgba(16, 24, 34, 0.16)')
  } else {
    set('--shadow-sm', 'none')
    set('--shadow-md', 'none')
  }

  // Tipografía
  const fonts = FONT_STACKS[config.font]
  set('--font-sans', fonts.stack)
  set('--font-mono', fonts.monoStack)
  root.style.fontSize = `${FONT_SCALES[config.fontScale].rootPx}px`

  // Atributos de estado
  root.dataset.theme = palette.isDark ? 'dark' : 'light'
  root.dataset.palette = config.palette
  root.dataset.contrast = config.highContrast ? 'high' : 'normal'
  root.dataset.perf = String(config.performance)
  root.dataset.anim = String(config.animations)
  root.style.colorScheme = palette.isDark ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [config, setConfigState] = useState<ThemeConfig>(loadConfig)

  useEffect(() => {
    applyTheme(config)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
    } catch {
      /* almacenamiento no disponible */
    }
  }, [config])

  const setConfig = useCallback((patch: Partial<ThemeConfig>) => {
    setConfigState((current) => ({ ...current, ...patch }))
  }, [])

  const setPalette = useCallback((palette: PaletteId) => {
    setConfigState((current) => ({ ...current, palette }))
  }, [])

  const setCustom = useCallback((patch: Partial<CustomColors>) => {
    setConfigState((current) => ({ ...current, custom: { ...current.custom, ...patch } }))
  }, [])

  const setFont = useCallback((font: FontId) => {
    setConfigState((current) => ({ ...current, font }))
  }, [])

  const setFontScale = useCallback((fontScale: FontScale) => {
    setConfigState((current) => ({ ...current, fontScale }))
  }, [])

  const toggle = useCallback(
    (key: 'specular' | 'noise' | 'shadows' | 'animations' | 'highContrast' | 'performance') => {
      setConfigState((current) => ({ ...current, [key]: !current[key] }))
    },
    [],
  )

  const reset = useCallback(() => setConfigState(DEFAULT_THEME), [])

  const value = useMemo<ThemeContextValue>(
    () => ({ config, setConfig, setPalette, setCustom, setFont, setFontScale, toggle, reset }),
    [config, setConfig, setPalette, setCustom, setFont, setFontScale, toggle, reset],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** Hook de tema; devuelve valores por defecto si no hay ThemeProvider (p. ej. en tests). */
export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext)
  if (ctx) return ctx
  const noop = () => undefined
  return {
    config: DEFAULT_THEME,
    setConfig: noop,
    setPalette: noop,
    setCustom: noop,
    setFont: noop,
    setFontScale: noop,
    toggle: noop,
    reset: noop,
  } as ThemeContextValue
}