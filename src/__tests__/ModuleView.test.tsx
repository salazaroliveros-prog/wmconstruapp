import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ModuleView from '../routes/ModuleView'
import { appModules } from '../routes/moduleCatalog'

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

const projectModule = appModules.find((module) => module.id === 'projects')!

const renderModuleView = (module: typeof projectModule, userId = 'test-user', userLabel = 'persona@example.com') => {
  return render(
    <MemoryRouter initialEntries={['/projects']}>
      <ModuleView module={module} userId={userId} userLabel={userLabel} />
    </MemoryRouter>
  )
}

describe('ModuleView local CRUD', () => {
  beforeEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('rejects required fields and progress above 100 percent', async () => {
    const user = userEvent.setup()
    renderModuleView(projectModule)

    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Completa los campos requeridos')

    await user.type(screen.getByLabelText(/Nombre del proyecto/i), 'Hospital Central')
    await user.type(screen.getByLabelText(/Código/i), 'HC-001')
    await user.type(screen.getByLabelText(/Cliente/i), 'Municipalidad')
    await user.type(screen.getByLabelText(/Ubicación/i), 'Zona 1')
    await user.type(screen.getByLabelText(/Avance/i), '101')
    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }))

    expect(screen.getByRole('alert')).toHaveTextContent('avance máximo es 100%')
  }, 15000)

  it('creates, searches, edits and deletes a project record', async () => {
    const user = userEvent.setup()
    renderModuleView(projectModule)

    await user.type(screen.getByLabelText(/Nombre del proyecto/i), 'Hospital Central')
    await user.type(screen.getByLabelText(/Código/i), 'HC-001')
    await user.type(screen.getByLabelText(/Cliente/i), 'Municipalidad')
    await user.type(screen.getByLabelText(/Ubicación/i), 'Zona 1')
    await user.type(screen.getByLabelText(/Avance/i), '35')
    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }))

    expect(await screen.findByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Buscar proyectos' }), 'Hospital')
    expect(screen.getByRole('heading', { name: 'Hospital Central' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const nameInput = screen.getByLabelText(/Nombre del proyecto/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Hospital Centro')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('heading', { name: 'Hospital Centro' })).toBeInTheDocument()

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    // Forzar re-render para que se refleje la eliminación (en Firebase real, onSnapshot lo haría automáticamente)
    const searchbox = screen.getByRole('searchbox', { name: 'Buscar proyectos' })
    await user.type(searchbox, 'x')
    await user.clear(searchbox)

    expect(screen.queryByRole('heading', { name: 'Hospital Centro' })).not.toBeInTheDocument()
  }, 15000)
})
