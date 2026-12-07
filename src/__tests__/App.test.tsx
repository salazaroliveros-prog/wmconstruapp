import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { screen } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { moduleForms } from '../routes/moduleCatalog'
import { appModules } from '../routes/moduleCatalog'

vi.mock('../routes/localModuleStore', () => ({
  useLocalModuleRecords: () => ({
    key: 'test-key',
    records: [],
    save: vi.fn().mockReturnValue(true),
    getSnapshot: vi.fn().mockResolvedValue([]),
  }),
  moduleStorageKey: (uid: string, moduleId: string) => `test:${uid}:${moduleId}`,
}))

vi.mock('../firebase', async () => {
  const actual = await vi.importActual<typeof import('../firebase')>('../firebase')
  return {
    ...actual,
    isFirebaseConfigured: () => false,
    getAuthInstance: () => null,
    getDbInstance: () => null,
  }
})

describe('wmconstruapp Application - UI Tests', () => {
  beforeEach(() => {
    // Ensure clean DOM state before each test
    document.body.innerHTML = ''
    // Add viewport meta tag for tests
    const metaViewport = document.createElement('meta')
    metaViewport.name = 'viewport'
    metaViewport.content = 'width=device-width, initial-scale=1.0'
    document.head.appendChild(metaViewport)
    // Add theme color meta tag for tests
    const metaThemeColor = document.createElement('meta')
    metaThemeColor.name = 'theme-color'
    metaThemeColor.content = '#1976d2'
    document.head.appendChild(metaThemeColor)
  })

  it('should render the header with correct title', () => {
    render(<App user={null} />)
    const header = screen.getByRole('heading', { level: 1 })
    expect(header).toHaveTextContent('wmconstruapp')
  })

  it('should render the description paragraph', () => {
    render(<App user={null} />)
    const paragraph = screen.getByText('Construction & Project Management')
    expect(paragraph).toBeInTheDocument()
  })

  it('should render a module-specific page with an honest empty state', () => {
    render(<App user={null} moduleId="inventory" />)
    expect(screen.getByRole('heading', { name: 'Inventario y compras' })).toBeInTheDocument()
    expect(screen.getByText('Datos locales activos')).toBeInTheDocument()
  })

  it('should render a distinct view and explicit data status for every operational module', () => {
    for (const module of appModules.filter((item) => item.id !== 'dashboard')) {
      const { unmount } = render(<App user={null} moduleId={module.id} />)
      expect(screen.getByRole('heading', { name: module.title })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: module.emptyTitle })).toBeInTheDocument()
      expect(screen.getByText(module.hasLocalForm ? 'Datos locales activos' : 'Datos por integrar')).toBeInTheDocument()
      unmount()
      cleanup()
    }
  })

  it('should have welcome section', () => {
    render(<App user={null} />)
    const welcomeSection = screen.getByText('Bienvenido a wmconstruapp')
    expect(welcomeSection).toBeInTheDocument()
  })

  it('should not present unconnected sample project or financial metrics as real data', () => {
    render(<App user={null} />)
    expect(screen.getByText('Sin proyectos conectados')).toBeInTheDocument()
    expect(screen.getByText('Sin presupuesto conectado')).toBeInTheDocument()
    expect(screen.queryByText('Edificio Norte')).not.toBeInTheDocument()
    expect(screen.queryByText('Centro Comercial')).not.toBeInTheDocument()
    expect(screen.queryByText('284K')).not.toBeInTheDocument()
    expect(screen.queryByText('74%')).not.toBeInTheDocument()
  })

  it('should have primary button', () => {
    render(<App user={null} />)
    const primaryBtn = screen.getByText('Explorar Características')
    expect(primaryBtn).toBeInTheDocument()
    expect(primaryBtn).toHaveAttribute('href', '#features')
  })

  it('should have secondary button', () => {
    render(<App user={null} />)
    const secondaryBtn = screen.getByText('Contacto')
    expect(secondaryBtn).toBeInTheDocument()
    expect(secondaryBtn).toHaveAttribute('href', '#contact')
  })

  it('should expose real feature and contact anchors', () => {
    const { container } = render(<App user={null} />)
    expect(container.querySelector('#features')).toBeInTheDocument()
    expect(container.querySelector('#contact')).not.toBe(screen.getByText('Contacto'))
  })

  it('should be accessible with focus styles', async () => {
    render(<App user={null} />)
    const primaryBtn = screen.getByText('Explorar Características')
    await userEvent.setup().tab()
    expect(primaryBtn).toHaveFocus()
  })
})
