import React, { useState, useRef, useEffect } from 'react'
import { createInternalSession, registerInternalAccount } from '../auth/internalAuth'
import { isFirebaseConfigured } from '../firebase'
import Logo from './Logo'

interface LoginProps {
  onLoginSuccess: () => void
}

type Mode = 'login' | 'register'

// Animated icon components
export const EmailIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
)

export const LockIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
)

export const UserIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

export const EyeIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const EyeOffIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)

export const SparkleIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
)

export const ArrowRightIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
)

export const ShieldIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
)

export const CloudIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
  </svg>
)

export const BotIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="3" width="20" height="18" rx="2" ry="2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
    <path d="M12 17c-1.7 0-3-1-3-3H9c0 1.1.9 2 2 2s2-.9 2-2h6c0 1.1.9 2 2 2s2-.9 2-2h-3c0 2-1.3 3-3 3z" />
  </svg>
)

export const LoadingSpinner = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite" />
    </path>
  </svg>
)

export const BarChartIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
)

const FloatingShapes = () => {
  const shapes = Array.from({ length: 5 }, (_, i) => (
    <div
      key={i}
      className="floating-shape"
      style={{
        '--delay': `${i * 1.2}s`,
        '--duration': `${12 + i * 3}s`,
        '--size': `${20 + i * 15}px`,
        '--x': `${10 + i * 20}%`,
        '--y': `${20 + i * 15}%`,
      } as React.CSSProperties}
    />
  ))
  return <div className="floating-shapes" aria-hidden="true">{shapes}</div>
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isLocalMode = !isFirebaseConfigured()

  const emailInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  // Focus email on mount
  useEffect(() => {
    emailInputRef.current?.focus()
  }, [])

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setPassword('')
    setShowPassword(false)
    // Focus appropriate field after mode switch
    setTimeout(() => {
      if (next === 'login') {
        emailInputRef.current?.focus()
      } else {
        emailInputRef.current?.focus()
      }
    }, 300)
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
      // Shake animation on error
      const form = document.querySelector('.login-form')
      form?.classList.add('shake')
      setTimeout(() => form?.classList.remove('shake'), 400)
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent, action: 'submit' | 'toggle') => {
    if (e.key === 'Enter' && action === 'submit') {
      handleLogin(e as unknown as React.FormEvent)
    }
    if (e.key === 'Enter' && action === 'toggle') {
      setShowPassword(!showPassword)
    }
  }

  return (
    <main className="login-page">
      {/* Floating ambient shapes */}
      <FloatingShapes />

      {/* Brand aside */}
      <aside className="login-aside" aria-label="Presentación de wmconstruapp">
        <div className="login-aside-inner">
          <div className="login-aside-brand">
            <Logo />
            <strong>wmconstruapp</strong>
          </div>
          <h2>Construye con control total de tu obra</h2>
          <p className="login-aside-lead">
            Plataforma integral para la gestión de proyectos de construcción: presupuestos,
            cronogramas, maquinaria, personal y finanzas en un solo lugar.
          </p>
          <ul className="login-highlights">
            <li>
              <span aria-hidden="true"><BarChartIcon /></span>
              Tablero ejecutivo con gráficas interactivas
            </li>
            <li>
              <span aria-hidden="true"><BotIcon /></span>
              Asistente técnico con motor heurístico local
            </li>
            <li>
              <span aria-hidden="true"><CloudIcon /></span>
              Sincronización remota y modo offline (PWA)
            </li>
          </ul>
        </div>
      </aside>

      {/* Glassmorphism card container */}
      <section className="login-container" aria-labelledby="login-heading">
        {/* Transparent glass card with reflection effects */}
        <div className="login-card glass-strong">
          {/* Reflection/shimmer overlay */}
          <div className="login-card-reflection" aria-hidden="true" />
          <div className="login-card-shine" aria-hidden="true" />

          <div className="login-card-content">
            <div className="login-brand" aria-label="wmconstruapp">
              <Logo />
              <p>Construction &amp; Project Management</p>
            </div>

            {isLocalMode && (
              <div className="mode-notice" role="note">
                <ShieldIcon className="icon-bounce" />
                <div>
                  <strong>Modo local (demo)</strong>
                  <span>Sin servidor: las cuentas y los datos se guardan únicamente en este navegador.</span>
                </div>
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
                <div className="input-wrapper">
                  <EmailIcon className="input-icon icon-bounce" />
                  <input
                    ref={emailInputRef}
                    type="email"
                    id="email"
                    placeholder="nombre@empresa.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    onKeyDown={(e) => handleKeyDown(e, 'submit')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password">Contraseña <span aria-hidden="true">*</span></label>
                <div className="input-wrapper password-wrapper">
                  <LockIcon className="input-icon icon-bounce" />
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Ingresa tu contraseña'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    onKeyDown={(e) => handleKeyDown(e, 'submit')}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? 'Alternar visibilidad: ocultar' : 'Alternar visibilidad: mostrar'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((current) => !current)}
                    onKeyDown={(e) => handleKeyDown(e, 'toggle')}
                  >
                    {showPassword ? <EyeOffIcon className="icon-bounce" /> : <EyeIcon className="icon-bounce" />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={loading} aria-busy={loading}>
                {loading ? (
                  <>
                    <LoadingSpinner className="btn-spinner" />
                    <span>{mode === 'register' ? 'Creando...' : 'Iniciando...'}</span>
                  </>
                ) : (
                  <>
                    <span>{mode === 'register' ? 'Crear cuenta' : 'Ingresar'}</span>
                    <ArrowRightIcon className="icon-bounce" />
                  </>
                )}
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
          </div>
        </div>
      </section>
    </main>
  )
}