import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AppNavigator from '../components/AppNavigator'

/**
 * Prueba de humo de extremo a extremo sin Firebase:
 * inicia sesión en modo local, valida que todos los módulos abren y
 * hace CRUD completo en el módulo de Proyectos.
 */
vi.mock('../firebase', async () => {
  const actual = await vi.importActual<typeof import('../firebase')>('../firebase')
  return {
    ...actual,
    isFirebaseConfigured: () => false,
    getAuthInstance: () => null,
    getDbInstance: () => null,
  }
})

vi.mock('../routes/localModuleStore', () => {
  let mockRecords: any[] = []
  return {
    useLocalModuleRecords: () => ({
      key: 'test-key',
      get records() {
        return mockRecords
      },
      save: vi.fn((nextRecords: any[]) => {
        mockRecords = [...nextRecords]
        return true
      }),
      getSnapshot: vi.fn().mockResolvedValue(mockRecords),
    }),
    moduleStorageKey: (uid: string, moduleId: string) => `test:${uid}:${moduleId}`,
  }
})

// Mock internalAuth to simulate login flow
let currentUser: { uid: string; email: string } | null = null
let authSubscribers: Array<(user: { uid: string; email: string } | null) => void> = []

vi.mock('../auth/internalAuth', () => ({
  getInternalSession: () => currentUser,
  clearInternalSession: vi.fn(() => {
    currentUser = null
    authSubscribers.forEach(cb => cb(null))
  }),
  onInternalSessionChange: (cb: (user: { uid: string; email: string } | null) => void) => {
    authSubscribers.push(cb)
    return () => {
      authSubscribers = authSubscribers.filter(s => s !== cb)
    }
  },
  createInternalSession: vi.fn(async (email: string, _password: string) => {
    currentUser = { uid: 'test', email }
    authSubscribers.forEach(cb => cb(currentUser))
  }),
  registerInternalAccount: vi.fn(async (email: string, _password: string) => {
    currentUser = { uid: 'test', email }
    authSubscribers.forEach(cb => cb(currentUser))
  }),
}))

vi.mock('../components/Login', () => {
  // Use the real Login component but with mocked auth
  return vi.importActual('../components/Login')
})

describe('wmconstruapp - smoke: sesión local, todos los módulos y CRUD', () => {
  const modulosCRUD = [
    'Proyectos',
    'Presupuestos APU',
    'Cotizaciones',
    'Cronograma',
    'Maquinaria',
    'Personal',
    'Planillas',
    'Gastos',
    'Facturas FEL',
    'Inventario',
    'Reportes',
    'Asistente IA',
    'Correo',
    'Equipo',
    'Configuración',
  ]

  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    cleanup()
    currentUser = null
    authSubscribers = []
  })

  it('inicia sesión sin Firebase, recorre todos los módulos y hace CRUD en Proyectos', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    // --- Registro y sesión en modo local (Firebase no configurado) ---
    // Click "Crea una cuenta" to switch to register mode
    await user.click(screen.getByRole('button', { name: /crea una cuenta/i }))
    
    // Fill registration form
    await user.type(screen.getByLabelText(/correo electrónico/i), 'persona@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'clave-valida-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    // Dashboard abierto - check sidebar brand for app title
    const sidebar = await screen.findByRole('navigation', { name: 'Navegación principal' })
    expect(screen.getByText('wmconstruapp')).toBeInTheDocument()
    expect(screen.getByText(/Usuario: persona@example.com/)).toBeInTheDocument()

    // --- Todos los módulos del menú abren su vista ---
    const nav = within(sidebar).getByRole('navigation', { name: 'Módulos' })
    const linkElements = within(nav).getAllByRole('link')
    const labels = linkElements.map((el) => el.textContent ?? '')
    expect(labels.sort()).toEqual(['Inicio', ...modulosCRUD].sort())

    for (const label of labels) {
      await user.click(within(nav).getByRole('link', { name: label }))
      // Dashboard has h2 "Bienvenido a wmconstruapp", other modules have h1 with module title
      if (label === 'Inicio') {
        expect(screen.getByRole('heading', { name: 'Bienvenido a wmconstruapp' })).toBeInTheDocument()
      } else {
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
        expect(
          screen.getByText(/Datos locales activos|Datos por integrar/)
        ).toBeInTheDocument()
      }
    }

    // --- CRUD completo en el módulo Proyectos ---
    await user.click(screen.getByRole('link', { name: 'Proyectos' }))

    await user.type(screen.getByLabelText(/Nombre del proyecto/i), 'Hospital Central')
    await user.type(screen.getByLabelText(/Código/i), 'HC-001')
    await user.type(screen.getByLabelText(/Cliente/i), 'Municipalidad')
    await user.type(screen.getByLabelText(/Ubicación/i), 'Zona 1')
    await user.type(screen.getByLabelText(/Presupuesto/i), '250000')
    await user.type(screen.getByLabelText(/Avance/i), '35')
    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }))

    expect(await screen.findByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    // Búsqueda
    await user.type(screen.getByRole('searchbox', { name: 'Buscar proyectos' }), 'Hospital')
    expect(screen.getByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    // Edición
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const nombreInput = screen.getByLabelText(/Nombre del proyecto/i)
    await user.clear(nombreInput)
    await user.type(nombreInput, 'Hospital Centro')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('heading', { name: 'Hospital Centro' })).toBeInTheDocument()

    // Eliminación
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))
    const searchbox = screen.getByRole('searchbox', { name: 'Buscar proyectos' })
    await user.type(searchbox, 'x')
    await user.clear(searchbox)
    expect(screen.queryByRole('heading', { name: 'Hospital Centro' })).not.toBeInTheDocument()
  }, 30000)
})