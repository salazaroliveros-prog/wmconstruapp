/**
 * Sistema de notificaciones desacoplado (pub/sub).
 * Cualquier parte de la app puede emitir notificaciones sin acoplarse al
 * componente que las renderiza (NotificationCenter).
 */

export type NotificationType = 'info' | 'success' | 'warning' | 'error'

export interface NotificationAction {
  label: string
  onClick: () => void
}

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  message?: string
  actions?: NotificationAction[]
  /** Si es true, no se cierra automáticamente. */
  persistent?: boolean
  /** Tiempo de auto-cierre en ms (si no es persistente). */
  timeout?: number
  createdAt: number
}

type Listener = (notification: AppNotification) => void

const listeners = new Set<Listener>()
let counter = 0

/** Suscribe un listener; devuelve función para desuscribir. */
export const subscribeNotifications = (listener: Listener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export type NotificationInput = Omit<AppNotification, 'id' | 'createdAt'> & { id?: string }

/** Emite una notificación a todos los listeners. Devuelve el id generado. */
export const pushNotification = (input: NotificationInput): string => {
  const id = input.id ?? `notif-${Date.now()}-${counter++}`
  const notification: AppNotification = {
    type: input.type ?? 'info',
    title: input.title,
    message: input.message,
    actions: input.actions,
    persistent: input.persistent,
    timeout: input.timeout,
    id,
    createdAt: Date.now(),
  }
  listeners.forEach((listener) => listener(notification))
  return id
}

/** Tipos de icono por variante. */
export const notificationIcon = (type: NotificationType): string => {
  switch (type) {
    case 'success':
      return '✓'
    case 'warning':
      return '⚠'
    case 'error':
      return '✕'
    default:
      return 'ℹ'
  }
}