/**
 * Design Tokens - Single Source of Truth for UI Design System
 * Aligned with docs/05-ui-ux-y-movil.md specification
 * All values as CSS Custom Properties for runtime theming
 */

export const DESIGN_TOKENS = {
  // Layout
  layout: {
    sidebarWidth: '264px',
    topbarHeight: '56px',
    maxContentWidth: '1480px',
    borderRadius: {
      xs: '3px',
      sm: '6px',
      md: '8px',
      lg: '12px',
      xl: '16px',
      '2xl': '24px',
      full: '9999px',
    },
    spacing: {
      1: '2px',
      2: '4px',
      3: '6px',
      4: '8px',
      5: '12px',
      6: '16px',
      7: '20px',
      8: '24px',
      10: '32px',
    },
  },

  // Color Palette - Aligned with docs/05-ui-ux-y-movil.md
  // Primary accent: Teal #0f766e (teal-700)
  colors: {
    // Brand colors (from logo)
    brand: {
      gold: '#e3a81c',
      goldStrong: '#c88808',
      goldSoft: '#f2c94c',
      navy: '#1e2a38',
      navy2: '#2a3a4d',
      slate: '#3c4a5a',
    },

    // Semantic colors (Light theme - default)
    light: {
      // Backgrounds
      bg: '#f8fafc',
      bgElevated: '#ffffff',
      bgMuted: '#f1f5f9',

      // Text
      text: '#16202b',
      textMuted: '#5b6675',
      textSubtle: '#94a3b8',

      // Borders
      border: '#cbd5e1',
      borderStrong: '#94a3b8',

      // Primary (Brand Navy)
      primary: '#1e2a38',
      primaryHover: '#2a3a4d',
      primarySoft: 'rgba(227, 168, 28, 0.12)',

      // Accent (Teal per docs)
      accent: '#0f766e',
      accentStrong: '#0d9488',
      accentSoft: '#ccfbf1',
      onAccent: '#ffffff',

      // Status
      success: '#059669',
      successSoft: '#d1fae5',
      warning: '#d97706',
      warningSoft: '#fef3c7',
      danger: '#dc2626',
      dangerSoft: '#fee2e2',

      // Glass
      glassBg: 'rgba(255, 255, 255, 0.72)',
      glassBgStrong: 'rgba(255, 255, 255, 0.88)',
      glassBgSubtle: 'rgba(255, 255, 255, 0.48)',
      glassBorder: 'rgba(22, 32, 43, 0.08)',
      glassBorderStrong: 'rgba(22, 32, 43, 0.16)',
      glassBlur: '24px',
      glassBlurStrong: '40px',
    },

    // Dark theme
    dark: {
      bg: '#0a0f14',
      bgElevated: 'rgba(28, 38, 52, 0.65)',
      bgMuted: 'rgba(255, 255, 255, 0.04)',
      text: '#eef2f7',
      textMuted: '#8b9cb3',
      textSubtle: '#5e6e7e',
      border: 'rgba(255, 255, 255, 0.06)',
      borderStrong: 'rgba(255, 255, 255, 0.12)',
      primary: '#e3a81c',
      primaryHover: '#f0b429',
      primarySoft: 'rgba(227, 168, 28, 0.14)',
      accent: '#14b8a6',
      accentStrong: '#0d9488',
      accentSoft: 'rgba(20, 184, 166, 0.14)',
      onAccent: '#0a0f14',
      success: '#34d399',
      successSoft: 'rgba(52, 211, 153, 0.12)',
      warning: '#fbbf24',
      warningSoft: 'rgba(251, 191, 36, 0.12)',
      danger: '#fb7185',
      dangerSoft: 'rgba(251, 113, 133, 0.16)',
      glassBg: 'rgba(28, 38, 52, 0.62)',
      glassBgStrong: 'rgba(28, 38, 52, 0.84)',
      glassBgSubtle: 'rgba(28, 38, 52, 0.45)',
      glassBorder: 'rgba(255, 255, 255, 0.1)',
      glassBorderStrong: 'rgba(255, 255, 255, 0.16)',
      glassBlur: '24px',
      glassBlurStrong: '40px',
    },
  },

  // Typography
  typography: {
    fontFamilies: {
      sans: '"Inter Variable", "Plus Jakarta Sans Variable", "Segoe UI", system-ui, sans-serif',
      mono: '"JetBrains Mono Variable", ui-monospace, monospace',
      heading: '"Plus Jakarta Sans Variable", "Inter Variable", system-ui, sans-serif',
    },
    fontSizes: {
      xs: '0.65rem',    // 10.4px
      sm: '0.75rem',    // 12px
      base: '0.875rem', // 14px
      md: '0.9375rem',  // 15px
      lg: '1rem',       // 16px
      xl: '1.125rem',   // 18px
      '2xl': '1.25rem', // 20px
      '3xl': '1.5rem',  // 24px
    },
    lineHeights: {
      tight: '1.2',
      snug: '1.35',
      normal: '1.5',
      relaxed: '1.6',
    },
    fontWeights: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
    },
  },

  // Shadows
  shadows: {
    xs: '0 0.5px 1px rgba(16, 24, 34, 0.03), 0 1px 2px rgba(16, 24, 34, 0.04)',
    sm: '0 1px 2px rgba(16, 24, 34, 0.03), 0 4px 12px rgba(16, 24, 34, 0.05)',
    md: '0 4px 16px rgba(16, 24, 34, 0.08), 0 12px 32px rgba(16, 24, 34, 0.06)',
    lg: '0 12px 32px rgba(16, 24, 34, 0.1), 0 24px 48px rgba(16, 24, 34, 0.08)',
    xl: '0 16px 48px rgba(16, 24, 34, 0.12), 0 32px 64px rgba(16, 24, 34, 0.1)',
    accent: '0 6px 20px rgba(15, 118, 110, 0.18), 0 12px 32px rgba(15, 118, 110, 0.12)',
    accentStrong: '0 10px 28px rgba(15, 118, 110, 0.24), 0 20px 48px rgba(15, 118, 110, 0.16)',
  },

  // Animations
  animations: {
    durations: {
      fast: '100ms',
      base: '180ms',
      slow: '280ms',
    },
    easings: {
      fluid: 'cubic-bezier(0.16, 1, 0.3, 1)',
      spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      out: 'cubic-bezier(0, 0, 0.2, 1)',
    },
  },

  // Breakpoints (aligned with doc spec: mobile < 768px)
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  },

  // Z-index scale
  zIndex: {
    base: '0',
    dropdown: '1000',
    sticky: '1100',
    modal: '1200',
    popover: '1300',
    tooltip: '1400',
    toast: '1500',
    sidebar: '40',
    topbar: '30',
    overlay: '35',
    mobileMenu: '40',
  },
} as const;

// CSS Custom Property names mapping
export const CSS_VAR_MAP = {
  // Layout
  '--sidebar-w': 'layout.sidebarWidth',
  '--topbar-h': 'layout.topbarHeight',
  '--max-content-w': 'layout.maxContentWidth',
  '--radius-xs': 'layout.borderRadius.xs',
  '--radius-sm': 'layout.borderRadius.sm',
  '--radius-md': 'layout.borderRadius.md',
  '--radius-lg': 'layout.borderRadius.lg',
  '--radius-xl': 'layout.borderRadius.xl',
  '--radius-2xl': 'layout.borderRadius.2xl',
  '--radius-full': 'layout.borderRadius.full',
  '--space-1': 'layout.spacing.1',
  '--space-2': 'layout.spacing.2',
  '--space-3': 'layout.spacing.3',
  '--space-4': 'layout.spacing.4',
  '--space-5': 'layout.spacing.5',
  '--space-6': 'layout.spacing.6',
  '--space-7': 'layout.spacing.7',
  '--space-8': 'layout.spacing.8',
  '--space-10': 'layout.spacing.10',

  // Colors (Light - default)
  '--color-bg': 'colors.light.bg',
  '--color-bg-elevated': 'colors.light.bgElevated',
  '--color-bg-muted': 'colors.light.bgMuted',
  '--color-text': 'colors.light.text',
  '--color-text-muted': 'colors.light.textMuted',
  '--color-text-subtle': 'colors.light.textSubtle',
  '--color-border': 'colors.light.border',
  '--color-border-strong': 'colors.light.borderStrong',
  '--color-primary': 'colors.light.primary',
  '--color-primary-hover': 'colors.light.primaryHover',
  '--color-primary-soft': 'colors.light.primarySoft',
  '--color-accent': 'colors.light.accent',
  '--color-accent-strong': 'colors.light.accentStrong',
  '--color-accent-soft': 'colors.light.accentSoft',
  '--color-on-accent': 'colors.light.onAccent',
  '--color-success': 'colors.light.success',
  '--color-success-soft': 'colors.light.successSoft',
  '--color-warning': 'colors.light.warning',
  '--color-warning-soft': 'colors.light.warningSoft',
  '--color-danger': 'colors.light.danger',
  '--color-danger-soft': 'colors.light.dangerSoft',
  '--glass-bg': 'colors.light.glassBg',
  '--glass-bg-strong': 'colors.light.glassBgStrong',
  '--glass-bg-subtle': 'colors.light.glassBgSubtle',
  '--glass-border': 'colors.light.glassBorder',
  '--glass-border-strong': 'colors.light.glassBorderStrong',
  '--glass-blur': 'colors.light.glassBlur',
  '--glass-blur-strong': 'colors.light.glassBlurStrong',

  // Typography
  '--font-sans': 'typography.fontFamilies.sans',
  '--font-mono': 'typography.fontFamilies.mono',
  '--font-heading': 'typography.fontFamilies.heading',
  '--text-xs': 'typography.fontSizes.xs',
  '--text-sm': 'typography.fontSizes.sm',
  '--text-base': 'typography.fontSizes.base',
  '--text-md': 'typography.fontSizes.md',
  '--text-lg': 'typography.fontSizes.lg',
  '--text-xl': 'typography.fontSizes.xl',
  '--text-2xl': 'typography.fontSizes.2xl',
  '--text-3xl': 'typography.fontSizes.3xl',
  '--leading-tight': 'typography.lineHeights.tight',
  '--leading-snug': 'typography.lineHeights.snug',
  '--leading-normal': 'typography.lineHeights.normal',
  '--leading-relaxed': 'typography.lineHeights.relaxed',

  // Shadows
  '--shadow-xs': 'shadows.xs',
  '--shadow-sm': 'shadows.sm',
  '--shadow-md': 'shadows.md',
  '--shadow-lg': 'shadows.lg',
  '--shadow-xl': 'shadows.xl',
  '--shadow-accent': 'shadows.accent',
  '--shadow-accent-strong': 'shadows.accentStrong',

  // Animations
  '--duration-fast': 'animations.durations.fast',
  '--duration-base': 'animations.durations.base',
  '--duration-slow': 'animations.durations.slow',
  '--ease-fluid': 'animations.easings.fluid',
  '--ease-spring': 'animations.easings.spring',
  '--ease-out': 'animations.easings.out',

  // Breakpoints (for reference in JS)
  '--bp-sm': 'breakpoints.sm',
  '--bp-md': 'breakpoints.md',
  '--bp-lg': 'breakpoints.lg',
  '--bp-xl': 'breakpoints.xl',
  '--bp-2xl': 'breakpoints.2xl',
} as const;

// TypeScript types for design tokens
export type DesignTokens = typeof DESIGN_TOKENS;
export type ColorPalette = 'light' | 'dark';
export type FontFamily = keyof typeof DESIGN_TOKENS.typography.fontFamilies;
export type FontSize = keyof typeof DESIGN_TOKENS.typography.fontSizes;
export type Spacing = keyof typeof DESIGN_TOKENS.layout.spacing;
export type BorderRadius = keyof typeof DESIGN_TOKENS.layout.borderRadius;
export type Shadow = keyof typeof DESIGN_TOKENS.shadows;
export type Breakpoint = keyof typeof DESIGN_TOKENS.breakpoints;
export type ZIndex = keyof typeof DESIGN_TOKENS.zIndex;

// Helper to get nested value from token object
export function getToken<T>(path: string): T {
  const keys = path.split('.');
  let value: any = DESIGN_TOKENS;
  for (const key of keys) {
    value = value?.[key];
    if (value === undefined) break;
  }
  return value as T;
}