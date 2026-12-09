import React from 'react'
import { ShieldIcon } from './Login'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

/**
 * Límite de errores: captura fallos de render y muestra un estado recuperable
 * sin romper toda la aplicación (mejora la robustez frente a software empresarial).
 */
export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Error inesperado.',
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="login-page">
          <section className="login-container" role="alert">
            <div className="login-card glass-strong">
              <div className="login-card-reflection" aria-hidden="true" />
              <div className="login-card-shine" aria-hidden="true" />
              <div className="login-card-content" style={{ padding: 'var(--space-6) var(--space-5)', textAlign: 'center' }}>
                <div style={{ width: 48, height: 48, margin: '0 auto var(--space-3)', color: 'var(--color-danger)' }}>
                  <ShieldIcon className="icon-pulse" />
                </div>
                <h1 style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--text-2xl)', fontWeight: 800 }}>Algo salió mal</h1>
                <p className="login-subtitle">Ocurrió un error inesperado. Puedes intentar de nuevo.</p>
                <p className="error-message" style={{ margin: 'var(--space-4) 0' }}>{this.state.message}</p>
                <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={this.handleReload}>
                  Reintentar
                </button>
              </div>
            </div>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}