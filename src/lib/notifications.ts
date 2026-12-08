/**
 * Sistema de notificaciones desacoplado (pub/sub) con historial persistente.
 * Cualquier parte de la app puede emitir notificaciones sin acoplarse al
 * componente que las renderiza (NotificationCenter).
 */

export type NotificationType = 'info' | 'success' | 'warning' | 'error'
export type NotificationCategory = 'budget' | 'schedule' | 'quotes' | 'inventory' | 'payroll' | 'system' | 'ai' | 'general'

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
  /** Categoría para filtrado y agrupación */
  category?: NotificationCategory
  /** ID del proyecto relacionado */
  projectId?: string
  /** ID del módulo relacionado */
  moduleId?: string
  /** URL de navegación directa */
  actionUrl?: string
  /** Prioridad */
  priority?: 'low' | 'normal' | 'high' | 'critical'
  /** Si ha sido leída por el usuario */
  read?: boolean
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

export type NotificationInput = Omit<AppNotification, 'id' | 'createdAt' | 'read'> & { id?: string }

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
    category: input.category ?? 'general',
    projectId: input.projectId,
    moduleId: input.moduleId,
    actionUrl: input.actionUrl,
    priority: input.priority ?? 'normal',
    read: false,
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

/** Colores por categoría para badges */
export const categoryColor = (category: NotificationCategory): string => {
  switch (category) {
    case 'budget':
      return 'var(--color-accent)'
    case 'schedule':
      return 'var(--color-warning)'
    case 'quotes':
      return 'var(--color-success)'
    case 'inventory':
      return 'var(--color-primary)'
    case 'payroll':
      return 'var(--color-danger)'
    case 'ai':
      return 'var(--brand-gold)'
    case 'system':
      return 'var(--color-text-muted)'
    default:
      return 'var(--color-text-subtle)'
  }
}

/** Etiqueta legible por categoría */
export const categoryLabel = (category: NotificationCategory): string => {
  switch (category) {
    case 'budget':
      return 'Presupuesto'
    case 'schedule':
      return 'Cronograma'
    case 'quotes':
      return 'Cotizaciones'
    case 'inventory':
      return 'Inventario'
    case 'payroll':
      return 'Planillas'
    case 'ai':
      return 'IA'
    case 'system':
      return 'Sistema'
    default:
      return 'General'
  }
}

/** Historial persistente en localStorage por usuario */
const HISTORY_KEY = (userId: string) => `wmconstruapp:notifications:${userId}`

/** Carga historial del usuario */
export const loadNotificationHistory = (userId: string): AppNotification[] => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Guarda historial del usuario (máx 200 entradas) */
export const saveNotificationHistory = (userId: string, notifications: AppNotification[]): void => {
  try {
    const toSave = notifications.slice(-200)
    localStorage.setItem(HISTORY_KEY(userId), JSON.stringify(toSave))
  } catch {
    // Ignorar errores de cuota
  }
}

/** Agrega notificación al historial */
export const addToHistory = (userId: string, notification: AppNotification): void => {
  const history = loadNotificationHistory(userId)
  history.push(notification)
  saveNotificationHistory(userId, history)
}

/** Marca notificación como leída */
export const markAsRead = (userId: string, notificationId: string): void => {
  const history = loadNotificationHistory(userId)
  const idx = history.findIndex((n) => n.id === notificationId)
  if (idx >= 0) {
    history[idx] = { ...history[idx], read: true }
    saveNotificationHistory(userId, history)
  }
}

/** Marca todas como leídas */
export const markAllAsRead = (userId: string): void => {
  const history = loadNotificationHistory(userId)
  const updated = history.map((n) => ({ ...n, read: true }))
  saveNotificationHistory(userId, updated)
}

/** Elimina notificación del historial */
export const removeFromHistory = (userId: string, notificationId: string): void => {
  const history = loadNotificationHistory(userId)
  const updated = history.filter((n) => n.id !== notificationId)
  saveNotificationHistory(userId, updated)
}

/** Limpia historial antiguo (más de 30 días) */
export const cleanupOldNotifications = (userId: string): void => {
  const history = loadNotificationHistory(userId)
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
  const updated = history.filter((n) => n.createdAt > cutoff)
  saveNotificationHistory(userId, updated)
}