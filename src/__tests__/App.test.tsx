import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { screen, within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AppNavigator from '../components/AppNavigator'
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

vi.mock('../components/Login', () => ({
  default: ({ onLoginSuccess }: { onLoginSuccess: () => void }) => (
    <main><h1 id="login-heading">Inicio de sesión</h1><button onClick={onLoginSuccess}>Entrar</button></main>
  ),
}))

const mockUser = { uid: 'test', email: 'test@example.com' }

vi.mock('../auth/internalAuth', () => ({
  getInternalSession: () => mockUser,
  clearInternalSession: vi.fn(),
  onInternalSessionChange: (cb: (user: typeof mockUser | null) => void) => {
    cb(mockUser)
    return () => {}
  },
  createInternalSession: vi.fn().mockResolvedValue(undefined),
  registerInternalAccount: vi.fn().mockResolvedValue(undefined),
}))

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

  it('should render the sidebar navigation with modules when authenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    const nav = await screen.findByRole('navigation', { name: 'Navegación principal' })
    expect(nav).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Proyectos' })).toBeInTheDocument()
  })

  it('should render a module-specific page with an honest empty state', async () => {
    render(
      <MemoryRouter initialEntries={['/inventory']}>
        <AppNavigator />
      </MemoryRouter>
    )

    expect(await screen.findByRole('heading', { name: 'Inventario y compras' })).toBeInTheDocument()
    expect(screen.getByText('Datos locales activos')).toBeInTheDocument()
  })

  it('should render a distinct view and explicit data status for every operational module', async () => {
    for (const module of appModules.filter((item) => item.id !== 'dashboard')) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[module.path]}>
          <AppNavigator />
        </MemoryRouter>
      )
      expect(await screen.findByRole('heading', { name: module.title })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: module.emptyTitle })).toBeInTheDocument()
      expect(screen.getByText(module.hasLocalForm ? 'Datos locales activos' : 'Datos por integrar')).toBeInTheDocument()
      unmount()
      cleanup()
    }
  })

  it('should have welcome section in dashboard hero', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    const welcomeSection = await screen.findByText('Bienvenido a wmconstruapp')
    expect(welcomeSection).toBeInTheDocument()
  })

  it('should not present unconnected sample project or financial metrics as real data', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    expect(await screen.findByText(/Operación activa|Datos por integrar/)).toBeInTheDocument()
    expect(screen.queryByText('Edificio Norte')).not.toBeInTheDocument()
    expect(screen.queryByText('Centro Comercial')).not.toBeInTheDocument()
    expect(screen.queryByText('284K')).not.toBeInTheDocument()
    expect(screen.queryByText('74%')).not.toBeInTheDocument()
  })

  it('should have primary button in hero', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    const primaryBtn = await screen.findByRole('link', { name: 'Explorar Características' })
    expect(primaryBtn).toBeInTheDocument()
    expect(primaryBtn).toHaveAttribute('href', '#features')
  })

  it('should have secondary button in hero', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    const secondaryBtn = await screen.findByRole('link', { name: 'Contacto' })
    expect(secondaryBtn).toBeInTheDocument()
    expect(secondaryBtn).toHaveAttribute('href', '#contact')
  })

  it('should expose real feature and contact anchors', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )
    expect(container.querySelector('#features')).toBeInTheDocument()
    expect(container.querySelector('#contact')).toBeInTheDocument()
  })

  it('should be accessible with focus styles', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    const user = userEvent.setup()
    await user.tab()
    const firstNavLink = screen.getByRole('link', { name: 'Inicio' })
    expect(firstNavLink).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Proyectos' })).toHaveFocus()
  })
})