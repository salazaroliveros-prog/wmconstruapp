import React, { useState } from 'react'
import { createInternalSession } from '../auth/internalAuth'
import '../App.css'

interface LoginProps {
  onLoginSuccess: () => void
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      await createInternalSession(email, password)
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

        {error && <div id="login-error" className="error-message" role="alert">{error}</div>}

        <h1 id="login-heading" tabIndex={-1}>Bienvenido de nuevo</h1>
        <p className="login-subtitle">Ingresa a tu espacio de proyectos.</p>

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
                placeholder="Ingresa tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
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
            {loading ? 'Iniciando...' : 'Ingresar'}
          </button>
        </form>

        <p className="footer-text">
          ¿No tienes cuenta? Contacta al administrador.
        </p>
      </section>
    </main>
  )
}