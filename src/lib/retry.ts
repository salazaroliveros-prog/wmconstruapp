/**
 * Utilidades de reintento con backoff exponencial para operaciones críticas.
 * Útil para llamadas a Firestore/Auth que pueden fallar transitoriamente (red, cuotas).
 */

export interface RetryOptions {
  /** Número máximo de intentos (incluye el primero). Default: 3 */
  maxAttempts?: number
  /** Delay base en ms. Default: 300ms */
  baseDelayMs?: number
  /** Factor de multiplicación por intento. Default: 2 */
  factor?: number
  /** Jitter aleatorio (0-1) para evitar thundering herd. Default: 0.2 */
  jitter?: number
  /** Códigos de error que NO se reintentan (ej: 'permission-denied', 'not-found') */
  nonRetryableCodes?: string[]
  /** Callback opcional en cada reintento */
  onRetry?: (attempt: number, error: unknown) => void
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  baseDelayMs: 300,
  factor: 2,
  jitter: 0.2,
  nonRetryableCodes: ['permission-denied', 'not-found', 'already-exists', 'invalid-argument', 'unauthenticated'],
  onRetry: () => {},
}

/**
 * Determina si un error es reintencible basándose en su código Firebase.
 */
export const isRetryableError = (error: unknown, nonRetryableCodes: string[]): boolean => {
  if (!error || typeof error !== 'object') return true // Error desconocido: reintentar
  const code = (error as { code?: string }).code
  if (!code) return true
  return !nonRetryableCodes.some((c) => code.includes(c))
}

/**
 * Ejecuta una función async con reintentos y backoff exponencial.
 * Lanza el último error si se agotan los intentos.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  let lastError: unknown

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error

      // No reintentar si es el último intento o el error no es reintencible
      if (attempt === opts.maxAttempts || !isRetryableError(error, opts.nonRetryableCodes)) {
        throw error
      }

      // Calcular delay con backoff exponencial + jitter
      const exponentialDelay = opts.baseDelayMs * Math.pow(opts.factor, attempt - 1)
      const jitterAmount = exponentialDelay * opts.jitter * Math.random()
      const delay = Math.min(exponentialDelay + jitterAmount, 10000) // Cap a 10s

      opts.onRetry(attempt, error)
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }

  throw lastError
}

/**
 * Wrapper para operaciones de Firestore con reintentos estándar.
 * Uso: await withFirestoreRetry(() => setDoc(docRef, data))
 */
export const withFirestoreRetry = <T>(fn: () => Promise<T>) =>
  withRetry(fn, {
    maxAttempts: 3,
    baseDelayMs: 300,
    factor: 2,
    nonRetryableCodes: ['permission-denied', 'not-found', 'already-exists', 'invalid-argument', 'unauthenticated'],
  })

/**
 * Wrapper para operaciones de Auth con reintentos estándar.
 */
export const withAuthRetry = <T>(fn: () => Promise<T>) =>
  withRetry(fn, {
    maxAttempts: 3,
    baseDelayMs: 500,
    factor: 2,
    nonRetryableCodes: ['invalid-email', 'weak-password', 'email-already-in-use', 'user-disabled', 'operation-not-allowed'],
  })