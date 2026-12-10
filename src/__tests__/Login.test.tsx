import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { screen } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import Login from '../components/Login'

vi.mock('../auth/internalAuth', () => ({
  getInternalSession: () => null,
  createInternalSession: vi.fn(async (email: string, password: string) => {
    if (!email.trim() || !password.trim()) {
      throw new Error('Correo y contraseña son requeridos.')
    }
    if (password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.')
    }
    return {
      uid: 'test-uid',
      email: 'test@test.com',
      displayName: 'test',
    }
  }),
  registerInternalAccount: vi.fn(async (email: string, password: string) => {
    if (!email.trim() || !password.trim()) {
      throw new Error('Correo y contraseña son requeridos.')
    }
    if (password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.')
    }
    return {
      uid: 'test-uid',
      email,
      displayName: email.split('@')[0],
    }
  }),
  clearInternalSession: vi.fn().mockResolvedValue(undefined),
  onInternalSessionChange: vi.fn(() => () => {}),
}))

describe('Login', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('creates an internal session with email and password', async () => {
    const onLoginSuccess = vi.fn()
    const user = userEvent.setup()

    render(<Login onLoginSuccess={onLoginSuccess} />)

    const email = screen.getByLabelText(/correo electrónico/i)
    const password = screen.getByLabelText(/contraseña/i)
    expect(email).toBeRequired()
    expect(password).toBeRequired()

    await user.type(email, 'persona@example.com')
    await user.type(password, 'segura')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(onLoginSuccess).toHaveBeenCalledOnce()
  })

  it('rejects a short password with an internal validation message', async () => {
    const user = userEvent.setup()

    render(<Login onLoginSuccess={vi.fn()} />)
    await user.type(screen.getByLabelText(/correo electrónico/i), 'persona@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), '123')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('al menos 6 caracteres')
  })

  it('switches to registration mode and creates an account', async () => {
    const onLoginSuccess = vi.fn()
    const user = userEvent.setup()

    render(<Login onLoginSuccess={onLoginSuccess} />)

    await user.click(screen.getByRole('button', { name: /crea una cuenta/i }))
    expect(screen.getByRole('heading', { name: /crea tu cuenta/i })).toBeInTheDocument()

    // Wait for component to stabilize after mode switch
    await vi.waitFor(() => screen.getByRole('button', { name: 'Crear cuenta' }))

    await user.type(screen.getByLabelText(/correo electrónico/i), 'nuevo@example.com')
    await user.type(screen.getByLabelText(/contraseña/i), 'segura123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(onLoginSuccess).toHaveBeenCalledOnce()
  })
})