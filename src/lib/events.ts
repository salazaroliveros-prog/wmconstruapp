/**
 * Nombres de eventos internos de la aplicación.
 * En un módulo aparte para evitar acoplamiento y facilitar los mocks en tests.
 */

/** Notifica cambios de registros en modo local (misma pestaña). */
export const RECORDS_CHANGE_EVENT = 'wmconstruapp:records-change'

/** Notifica cambios de sesión en modo local (misma pestaña). */
export const SESSION_CHANGE_EVENT = 'wmconstruapp:session-change'

/** Solicita abrir el panel de Personalización Visual y Cristal. */
export const APPEARANCE_OPEN_EVENT = 'wmconstruapp:appearance-open'