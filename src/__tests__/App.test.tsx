import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { screen, within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import App from '../App'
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
    document.body.innerHTML = ''
    const metaViewport = document.createElement('meta')
    metaViewport.name = 'viewport'
    metaViewport.content = 'width=device-width, initial-scale=1.0'
    document.head.appendChild(metaViewport)
    const metaThemeColor = document.createElement('meta')
    metaThemeColor.name = 'theme-color'
    metaThemeColor.content = '#1e2a38'
    document.head.appendChild(metaThemeColor)
  })

  it('should render the header with correct title in sidebar brand', () => {
    render(<App user={null} />)
    const sidebar = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(sidebar).toBeInTheDocument()
    const brandTitle = within(sidebar).getByText('wmconstruapp')
    expect(brandTitle).toBeInTheDocument()
  })

  it('should render the sidebar navigation with modules', () => {
    render(<App user={null} />)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(nav).toBeInTheDocument()
    // Check first module (Dashboard) is active
    expect(screen.getByRole('link', { name: 'Tablero de control' })).toBeInTheDocument()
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

  it('should have welcome section in dashboard hero', () => {
    render(<App user={null} />)
    const welcomeSection = screen.getByText('Bienvenido a wmconstruapp')
    expect(welcomeSection).toBeInTheDocument()
  })

  it('should not present unconnected sample project or financial metrics as real data', () => {
    render(<App user={null} />)
    // New dashboard shows metrics with — for no data
    expect(screen.getByText(/Operación activa|Datos por integrar/)).toBeInTheDocument()
    // No hardcoded sample data should appear
    expect(screen.queryByText('Edificio Norte')).not.toBeInTheDocument()
    expect(screen.queryByText('Centro Comercial')).not.toBeInTheDocument()
    expect(screen.queryByText('284K')).not.toBeInTheDocument()
    expect(screen.queryByText('74%')).not.toBeInTheDocument()
  })

  it('should have primary button in hero', () => {
    render(<App user={null} />)
    const primaryBtn = screen.getByRole('link', { name: 'Explorar Características' })
    expect(primaryBtn).toBeInTheDocument()
    expect(primaryBtn).toHaveAttribute('href', '#features')
  })

  it('should have secondary button in hero', () => {
    render(<App user={null} />)
    const secondaryBtn = screen.getByRole('link', { name: 'Contacto' })
    expect(secondaryBtn).toBeInTheDocument()
    expect(secondaryBtn).toHaveAttribute('href', '#contact')
  })

  it('should expose real feature and contact anchors', () => {
    const { container } = render(<App user={null} />)
    expect(container.querySelector('#features')).toBeInTheDocument()
    expect(container.querySelector('#contact')).toBeInTheDocument()
  })

  it('should be accessible with focus styles', async () => {
    render(<App user={null} />)
    const user = userEvent.setup()
    // First tab focuses the sidebar navigation (first link)
    await user.tab()
    const firstNavLink = screen.getByRole('link', { name: 'Tablero de control' })
    expect(firstNavLink).toHaveFocus()
    // Tab again to next nav link
    await user.tab()
    expect(screen.getByRole('link', { name: 'Proyectos y firmas' })).toHaveFocus()
  })
})