import React, { useState } from 'react'
import { createInternalSession, registerInternalAccount } from '../auth/internalAuth'
import { isFirebaseConfigured } from '../firebase'
import '../App.css'

interface LoginProps {
  onLoginSuccess: () => void
}

type Mode = 'login' | 'register'

export default function Login({ onLoginSuccess }: LoginProps) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isLocalMode = !isFirebaseConfigured()

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setPassword('')
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (mode === 'register') {
        await registerInternalAccount(email, password)
      } else {
        await createInternalSession(email, password)
      }
      onLoginSuccess()
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'No fue posible iniciar la sesión.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-container" aria-labelledby="login-heading">
        <div className="login-brand" aria-label="wmconstruapp">
          <span className="login-mark" aria-hidden="true">WM</span>
          <p>Construction &amp; Project Management</p>
        </div>

        {isLocalMode && (
          <div className="mode-notice" role="note">
            <strong>Modo local (demo)</strong>
            <span>Sin servidor: las cuentas y los datos se guardan únicamente en este navegador.</span>
          </div>
        )}

        {error && <div id="login-error" className="error-message" role="alert">{error}</div>}

        <h1 id="login-heading" tabIndex={-1}>
          {mode === 'register' ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}
        </h1>
        <p className="login-subtitle">
          {mode === 'register'
            ? 'Regístrate para acceder a tu espacio de proyectos.'
            : 'Ingresa a tu espacio de proyectos.'}
        </p>

        <form onSubmit={handleLogin} className="login-form">
          <p className="sr-only">Los campos marcados con asterisco son obligatorios.</p>
          <div className="form-group">
            <label htmlFor="email">Correo electrónico <span aria-hidden="true">*</span></label>
            <input
              type="email"
              id="email"
              placeholder="nombre@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Contraseña <span aria-hidden="true">*</span></label>
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Ingresa tu contraseña'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Alternar visibilidad: ocultar' : 'Alternar visibilidad: mostrar'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? (mode === 'register' ? 'Creando...' : 'Iniciando...') : (mode === 'register' ? 'Crear cuenta' : 'Ingresar')}
          </button>
        </form>

        <p className="footer-text">
          {mode === 'register' ? (
            <>
              ¿Ya tienes cuenta?{' '}
              <button type="button" className="link-button" onClick={() => switchMode('login')}>
                Inicia sesión
              </button>
            </>
          ) : (
            <>
              ¿No tienes cuenta?{' '}
              <button type="button" className="link-button" onClick={() => switchMode('register')}>
                Crea una cuenta
              </button>
            </>
          )}
        </p>
      </section>
    </main>
  )
}