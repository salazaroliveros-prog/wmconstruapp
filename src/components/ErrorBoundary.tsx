import React from 'react'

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
            <h1 style={{ textAlign: 'center' }}>Algo salió mal</h1>
            <p className="login-subtitle" style={{ textAlign: 'center' }}>
              Ocurrió un error inesperado. Puedes intentar de nuevo.
            </p>
            <p className="error-message">{this.state.message}</p>
            <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={this.handleReload}>
              Reintentar
            </button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}