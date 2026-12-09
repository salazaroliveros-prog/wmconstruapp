import { useTheme } from '../theme/ThemeContext'
import {
  BLUR_PRESETS,
  FONT_SCALES,
  FONT_STACKS,
  PALETTES,
  type FontId,
  type FontScale,
  type PaletteId,
} from '../theme/tokens'

interface AppearancePanelProps {
  open: boolean
  onClose: () => void
}

const PALETTE_ORDER: Array<Exclude<PaletteId, 'custom'>> = ['steel', 'blueprint', 'light']

const Switch = ({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: () => void
}) => (
  <label className="ap-switch">
    <span className="ap-switch-text">
      <strong>{label}</strong>
      {hint && <small>{hint}</small>}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`ap-switch-control ${checked ? 'is-on' : ''}`}
      onClick={onChange}
    >
      <span className="ap-switch-thumb" />
    </button>
  </label>
)

export default function AppearancePanel({ open, onClose }: AppearancePanelProps) {
  const { config, setConfig, setPalette, setCustom, setFont, setFontScale, toggle, reset } = useTheme()

  if (!open) return null

  return (
    <div className="ap-backdrop" role="presentation" onMouseDown={onClose}>
      <aside
        className="ap-panel glass"
        role="dialog"
        aria-modal="true"
        aria-label="Personalización Visual y Cristal"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="ap-header">
          <div>
            <p className="eyebrow">Ajustes del sistema</p>
            <h2>Personalización Visual y Cristal</h2>
          </div>
          <button type="button" className="ap-close" aria-label="Cerrar panel" onClick={onClose}>
            ×
          </button>
        </header>

        {/* Vista previa en tiempo real */}
        <section className="ap-preview" aria-label="Vista previa en tiempo real">
          <div className="ap-preview-card">
            <div className="ap-preview-kpi">
              <span className="ap-preview-label">Presupuesto en ejecución</span>
              <strong className="ap-preview-value">Q 1,250,000</strong>
              <span className="ap-badge ap-badge-warn">Alerta</span>
            </div>
            <div className="ap-preview-actions">
              <button type="button" className="ap-btn-primary">Botón primario</button>
              <button type="button" className="ap-btn-secondary">Secundario</button>
            </div>
            <div className="ap-preview-chart" role="img" aria-label="Gráfico de muestra">
              <span className="ap-bar h-46" />
              <span className="ap-bar h-72" />
              <span className="ap-bar h-58" />
              <span className="ap-bar h-88" />
              <span className="ap-bar h-64" />
            </div>
          </div>
        </section>

        {/* Desenfoque */}
        <section className="ap-section">
          <div className="ap-section-head">
            <h3>Desenfoque</h3>
            <span className="ap-value">{config.blur}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={config.blur}
            aria-label="Intensidad de desenfoque"
            onChange={(event) => setConfig({ blur: Number(event.target.value) })}
          />
          <div className="ap-presets">
            {BLUR_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className={`ap-chip ${config.blur === preset.value ? 'is-active' : ''}`}
                onClick={() => setConfig({ blur: preset.value })}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* Transparencia y bordes */}
        <section className="ap-section">
          <div className="ap-section-head">
            <h3>Transparencia del cristal</h3>
            <span className="ap-value">{Math.round(config.glassAlpha * 100)}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={90}
            step={5}
            value={Math.round(config.glassAlpha * 100)}
            aria-label="Transparencia del cristal"
            onChange={(event) => setConfig({ glassAlpha: Number(event.target.value) / 100 })}
          />
          <div className="ap-section-head">
            <h3>Brillo de bordes</h3>
            <span className="ap-value">{config.borderBrightness}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={config.borderBrightness}
            aria-label="Brillo de bordes"
            onChange={(event) => setConfig({ borderBrightness: Number(event.target.value) })}
          />
        </section>

        {/* Paleta */}
        <section className="ap-section">
          <h3>Paleta de colores</h3>
          <div className="ap-palettes">
            {PALETTE_ORDER.map((id) => {
              const palette = PALETTES[id]
              return (
                <button
                  key={id}
                  type="button"
                  className={`ap-palette ${config.palette === id ? 'is-active' : ''}`}
                  onClick={() => setPalette(id)}
                  aria-pressed={config.palette === id}
                >
                  <span
                    className="ap-palette-swatch"
                    style={{ '--swatch-bg': palette.appBg } as React.CSSProperties}
                  >
                    <span style={{ '--accent-bg': palette.colorAccent } as React.CSSProperties} />
                  </span>
                  <span className="ap-palette-text">
                    <strong>{palette.label}</strong>
                    <small>{palette.description}</small>
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              className={`ap-palette ${config.palette === 'custom' ? 'is-active' : ''}`}
              onClick={() => setPalette('custom')}
              aria-pressed={config.palette === 'custom'}
            >
              <span className="ap-palette-swatch ap-palette-custom">
                <span style={{ '--accent-bg': config.custom.accent } as React.CSSProperties} />
              </span>
              <span className="ap-palette-text">
                <strong>Personalizado</strong>
                <small>Color libre de primario, acento y tinte</small>
              </span>
            </button>
          </div>

          {config.palette === 'custom' && (
            <div className="ap-custom-colors">
              <label>
                <span>Primario</span>
                <input type="color" value={config.custom.primary} onChange={(e) => setCustom({ primary: e.target.value })} />
              </label>
              <label>
                <span>Acento</span>
                <input type="color" value={config.custom.accent} onChange={(e) => setCustom({ accent: e.target.value })} />
              </label>
              <label>
                <span>Tinte base</span>
                <input type="color" value={config.custom.base} onChange={(e) => setCustom({ base: e.target.value })} />
              </label>
            </div>
          )}
        </section>

        {/* Tipografía */}
        <section className="ap-section">
          <h3>Tipografía</h3>
          <div className="ap-fonts">
            {(Object.keys(FONT_STACKS) as FontId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`ap-chip ap-font-chip ${config.font === id ? 'is-active' : ''}`}
                style={{ '--font-stack': FONT_STACKS[id].stack } as React.CSSProperties}
                onClick={() => setFont(id)}
              >
                {FONT_STACKS[id].label}
              </button>
            ))}
          </div>
          <div className="ap-section-head">
            <h3>Tamaño de texto</h3>
          </div>
          <div className="ap-presets">
            {(Object.keys(FONT_SCALES) as FontScale[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`ap-chip ${config.fontScale === id ? 'is-active' : ''}`}
                onClick={() => setFontScale(id)}
              >
                {FONT_SCALES[id].label}
              </button>
            ))}
          </div>
        </section>

        {/* Efectos */}
        <section className="ap-section">
          <h3>Efectos visuales</h3>
          <div className="ap-switches">
            <Switch label="Reflejos especulares" hint="Bordes luminosos de 1px" checked={config.specular} onChange={() => toggle('specular')} />
            <Switch label="Textura de ruido" hint="Grano sutil de vidrio esmerilado" checked={config.noise} onChange={() => toggle('noise')} />
            <Switch label="Sombras de elevación" checked={config.shadows} onChange={() => toggle('shadows')} />
            <Switch label="Animaciones fluidas" checked={config.animations} onChange={() => toggle('animations')} />
            <Switch label="Alto contraste (exterior)" hint="Legibilidad bajo luz solar" checked={config.highContrast} onChange={() => toggle('highContrast')} />
            <Switch label="Modo rendimiento" hint="Reduce blur y animaciones" checked={config.performance} onChange={() => toggle('performance')} />
          </div>
        </section>

        <footer className="ap-footer">
          <button type="button" className="ap-btn-secondary ap-reset" onClick={reset}>
            Restaurar valores por defecto
          </button>
          <button type="button" className="ap-btn-primary" onClick={onClose}>
            Listo
          </button>
        </footer>
      </aside>
    </div>
  )
}