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
  })

  it('inicia sesión sin Firebase, recorre todos los módulos y hace CRUD en Proyectos', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppNavigator />
      </MemoryRouter>
    )

    // --- Registro y sesión en modo local (Firebase no configurado) ---
    // Crear la cuenta primero (el modo local exige cuentas registradas).
    await user.click(screen.getByRole('button', { name: /crea una cuenta/i }))
    await user.type(screen.getByLabelText(/correo electrónico/i), 'persona@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'clave-valida-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    // Dashboard abierto
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('wmconstruapp')
    expect(screen.getByText(/Usuario: persona@example.com/)).toBeInTheDocument()

    // --- Todos los módulos del menú abren su vista ---
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    const linkElements = within(nav).getAllByRole('link')
    const labels = linkElements.map((el) => el.textContent ?? '')
    expect(labels.sort()).toEqual(['Inicio', ...modulosCRUD].sort())

    for (const label of labels) {
      await user.click(screen.getByRole('link', { name: label }))
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
      if (label !== 'Inicio') {
        expect(
          screen.getByText(/Datos locales activos|Datos por integrar/)
        ).toBeInTheDocument()
      }
    }

    // --- CRUD completo en el módulo Proyectos ---
    await user.click(screen.getByRole('link', { name: 'Proyectos' }))

    await user.type(screen.getByLabelText('Nombre del proyecto'), 'Hospital Central')
    await user.type(screen.getByLabelText('Código'), 'HC-001')
    await user.type(screen.getByLabelText('Cliente'), 'Municipalidad')
    await user.type(screen.getByLabelText('Ubicación'), 'Zona 1')
    await user.type(screen.getByLabelText('Presupuesto (GTQ)'), '250000')
    await user.type(screen.getByLabelText('Avance (%)'), '35')
    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }))

    expect(await screen.findByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    // Búsqueda
    await user.type(screen.getByRole('searchbox', { name: 'Buscar registros' }), 'Hospital')
    expect(screen.getByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    // Edición
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const nombreInput = screen.getByLabelText('Nombre del proyecto')
    await user.clear(nombreInput)
    await user.type(nombreInput, 'Hospital Centro')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('heading', { name: 'Hospital Centro' })).toBeInTheDocument()

    // Eliminación
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))
    const searchbox = screen.getByRole('searchbox', { name: 'Buscar registros' })
    await user.type(searchbox, 'x')
    await user.clear(searchbox)
    expect(screen.queryByRole('heading', { name: 'Hospital Centro' })).not.toBeInTheDocument()
  }, 15000)
})
