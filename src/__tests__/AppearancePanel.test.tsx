import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from '../theme/ThemeContext'
import AppearancePanel from '../components/AppearancePanel'

const renderPanel = () =>
  render(
    <ThemeProvider>
      <AppearancePanel open onClose={() => undefined} />
    </ThemeProvider>,
  )

describe('AppearancePanel + ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    cleanup()
  })

  afterEach(() => {
    const root = document.documentElement
    for (const attr of ['data-palette', 'data-contrast', 'data-perf', 'data-anim', 'data-theme']) {
      root.removeAttribute(attr)
    }
    root.removeAttribute('style')
  })

  it('renderiza el panel con controles clave', () => {
    renderPanel()
    expect(screen.getByRole('dialog', { name: 'Personalización Visual y Cristal' })).toBeInTheDocument()
    expect(screen.getByLabelText('Intensidad de desenfoque')).toBeInTheDocument()
    expect(screen.getByLabelText('Transparencia del cristal')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Modo rendimiento' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Restaurar valores por defecto' })).toBeInTheDocument()
  })

  it('cambia la paleta y lo refleja en :root', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(screen.getByRole('button', { name: /Plano Arquitectónico/ }))
    expect(document.documentElement.getAttribute('data-palette')).toBe('blueprint')
  })

  it('restaura los valores por defecto', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(screen.getByRole('button', { name: /Luz de Obra/ }))
    expect(document.documentElement.getAttribute('data-palette')).toBe('light')
    await user.click(screen.getByRole('button', { name: 'Restaurar valores por defecto' }))
    expect(document.documentElement.getAttribute('data-palette')).toBe('steel')
  })
})