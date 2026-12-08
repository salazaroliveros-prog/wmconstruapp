import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { screen } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AppNavigator from '../components/AppNavigator'

const authState = vi.hoisted(() => ({ user: null as unknown }))

vi.mock('../auth/internalAuth', () => ({
  getInternalSession: () => authState.user,
  clearInternalSession: vi.fn(),
  onInternalSessionChange: vi.fn(() => () => {}),
  createInternalSession: vi.fn().mockResolvedValue(undefined),
  registerInternalAccount: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../components/Login', () => ({
  default: ({ onLoginSuccess }: { onLoginSuccess: () => void }) => (
    <main><h1 id="login-heading">Inicio de sesión</h1><button onClick={onLoginSuccess}>Entrar</button></main>
  ),
}))
vi.mock('../routes/localModuleStore', () => ({
  useLocalModuleRecords: () => ({
    key: 'test-key',
    records: [],
    save: vi.fn().mockReturnValue(true),
    getSnapshot: vi.fn().mockResolvedValue([]),
  }),
  moduleStorageKey: (uid: string, moduleId: string) => `test:${uid}:${moduleId}`,
}))
vi.mock('../firebase', () => ({
  isFirebaseConfigured: () => false,
}))

describe('AppNavigator', () => {
  it('renders login when no user is authenticated', async () => {
    authState.user = null
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Inicio de sesión' })).toBeInTheDocument()
  })

  it('renders accessible navigation and requested routes for an authenticated user', async () => {
    authState.user = { uid: 'test', email: 'persona@example.com' }
    render(
      <MemoryRouter initialEntries={['/projects']}>
        <AppNavigator />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Proyectos' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Facturas FEL' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inventario' })).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(16)
    expect(screen.getByRole('button', { name: 'Cerrar Sesión' })).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('link', { name: 'Inventario' }))
    expect(screen.getByRole('link', { name: 'Inventario' })).toHaveAttribute('aria-current', 'page')
  })
})