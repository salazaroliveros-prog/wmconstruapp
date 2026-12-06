import { useCallback, useEffect, useState } from 'react'
import {
  subscribeNotifications,
  pushNotification,
  notificationIcon,
  type AppNotification,
} from '../lib/notifications'
import { registerServiceWorker, watchInstallPrompt, applyUpdate } from '../lib/pwa'

/**
 * Centro de notificaciones global.
 * - Instalación de la app (beforeinstallprompt).
 * - Actualizaciones disponibles (nuevo Service Worker) con acción "Actualizar".
 * - Conectividad (sin conexión / reconexión).
 * - Confirmaciones de guardado/eliminación y alertas de negocio (vía pub/sub).
 */
export default function NotificationCenter() {
  const [items, setItems] = useState<AppNotification[]>([])

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  // Suscripción al bus de notificaciones.
  useEffect(() => {
    return subscribeNotifications((notification) => {
      setItems((current) =>
        current.some((item) => item.id === notification.id)
          ? current
          : [...current, notification],
      )
      if (!notification.persistent) {
        const timeout = notification.timeout ?? 5000
        window.setTimeout(() => dismiss(notification.id), timeout)
      }
    })
  }, [dismiss])

  // Instalación + actualización + conectividad.
  useEffect(() => {
    const stopInstallWatch = watchInstallPrompt()

    registerServiceWorker(() => {
      pushNotification({
        id: 'update-available',
        type: 'info',
        title: 'Actualización disponible',
        message: 'Hay una versión nueva de wmconstruapp sin instalar.',
        persistent: true,
        actions: [
          {
            label: 'Actualizar ahora',
            onClick: () => applyUpdate(),
          },
        ],
      })
    })

    const handleOffline = () => {
      pushNotification({
        id: 'offline',
        type: 'warning',
        title: 'Sin conexión',
        message: 'Trabajando en modo local. Tus cambios se guardan en este dispositivo.',
        persistent: true,
      })
    }
    const handleOnline = () => {
      setItems((current) => current.filter((item) => item.id !== 'offline'))
      pushNotification({
        type: 'success',
        title: 'Conexión restablecida',
        message: 'Puedes continuar trabajando con normalidad.',
      })
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)

    return () => {
      stopInstallWatch()
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="notification-center" role="region" aria-label="Notificaciones" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`toast toast-${item.type}`} role="status">
          <span className="toast-icon" aria-hidden="true">
            {notificationIcon(item.type)}
          </span>
          <div className="toast-body">
            <strong>{item.title}</strong>
            {item.message && <p>{item.message}</p>}
          </div>
          <div className="toast-actions">
            {item.actions?.map((action) => (
              <button
                key={action.label}
                type="button"
                className="toast-action"
                onClick={() => {
                  action.onClick()
                  dismiss(item.id)
                }}
              >
                {action.label}
              </button>
            ))}
            <button
              type="button"
              className="toast-close"
              aria-label="Cerrar notificación"
              onClick={() => dismiss(item.id)}
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}