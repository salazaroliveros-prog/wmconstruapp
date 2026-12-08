import { useCallback, useEffect, useState, useRef } from 'react'
import {
  subscribeNotifications,
  pushNotification,
  notificationIcon,
  categoryColor,
  categoryLabel,
  loadNotificationHistory,
  saveNotificationHistory,
  markAsRead,
  markAllAsRead,
  removeFromHistory,
  type AppNotification,
  type NotificationCategory,
  type NotificationAction,
} from '../lib/notifications'
import { registerServiceWorker, watchInstallPrompt, applyUpdate } from '../lib/pwa'
import { useNavigate } from 'react-router-dom'

/**
 * Centro de notificaciones global con historial persistente.
 * - Instalación de la app (beforeinstallprompt).
 * - Actualizaciones disponibles (nuevo Service Worker) con acción "Actualizar".
 * - Conectividad (sin conexión / reconexión).
 * - Confirmaciones de guardado/eliminación y alertas de negocio (vía pub/sub).
 * - Historial persistente por usuario con filtrado por categoría.
 * - Navegación directa a módulos/proyectos.
 */
function HistoryList({
  items,
  filterCategory,
  onFilterChange,
  onDismiss,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
  onActionClick,
  userId,
}: {
  items: AppNotification[]
  filterCategory: NotificationCategory | 'all'
  onFilterChange: (cat: NotificationCategory | 'all') => void
  onDismiss: (id: string) => void
  onMarkRead: (id: string) => void
  onMarkAllRead: () => void
  onNavigate: (url: string | undefined, id: string) => void
  onActionClick: (action: NotificationAction | undefined, id: string) => void
  userId: string
}) {
  const categories: Array<NotificationCategory | 'all'> = ['all', 'budget', 'schedule', 'quotes', 'inventory', 'payroll', 'ai', 'system', 'general']
  const filteredItems = items.filter((item) => filterCategory === 'all' || item.category === filterCategory)
  const unreadCount = items.filter((i) => !i.read).length

  if (items.length === 0) return null

  return (
    <div className="notification-history-panel" role="region" aria-label="Historial de notificaciones" style={{
      position: 'fixed',
      bottom: 'var(--space-16)',
      right: 'var(--space-5)',
      zIndex: 998,
      width: '100%',
      maxWidth: 420,
      maxHeight: '60vh',
      borderRadius: 'var(--radius-xl)',
      border: '1px solid var(--glass-border)',
      background: 'var(--glass-granular), var(--glass-bg)',
      boxShadow: 'var(--shadow-xl)',
      backdropFilter: 'blur(var(--glass-blur))',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        padding: 'var(--space-4)',
        borderBottom: '1px solid var(--glass-border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <h3 style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Historial</h3>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {unreadCount > 0 && (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: 'var(--text-xs)', padding: 'var(--space-1) var(--space-2)' }}
              onClick={onMarkAllRead}
            >
              Marcar todo leído
            </button>
          )}
        </div>
      </div>

      {/* Filtros por categoría */}
      <div style={{
        padding: 'var(--space-2) var(--space-4)',
        borderBottom: '1px solid var(--glass-border)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 'var(--space-1)',
        overflowX: 'auto',
      }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            style={{
              padding: 'var(--space-1) var(--space-2)',
              borderRadius: '999px',
              border: '1px solid var(--glass-border)',
              background: filterCategory === cat ? 'var(--color-accent)' : 'var(--glass-granular), var(--glass-bg)',
              color: filterCategory === cat ? 'var(--color-on-accent)' : 'var(--color-text-muted)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            onClick={() => onFilterChange(cat)}
          >
            {cat === 'all' ? 'Todas' : categoryLabel(cat)}
          </button>
        ))}
      </div>

      {/* Lista de notificaciones */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: 'var(--space-2)',
        maxHeight: '50vh',
      }}>
        {filteredItems.length === 0 ? (
          <div style={{
            padding: 'var(--space-6)',
            textAlign: 'center',
            color: 'var(--color-text-muted)',
            fontSize: 'var(--text-sm)',
          }}>
            Sin notificaciones{filterCategory !== 'all' ? ' en esta categoría' : ''}
          </div>
        ) : (
          filteredItems
            .sort((a, b) => b.createdAt - a.createdAt)
            .map((item) => (
              <div
                key={item.id}
                className={`history-item ${item.read ? 'read' : 'unread'}`}
                style={{
                  padding: 'var(--space-3)',
                  marginBottom: 'var(--space-2)',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${item.read ? 'var(--glass-border)' : categoryColor(item.category ?? 'general')}`,
                  background: item.read ? 'var(--glass-subtle)' : 'var(--glass-granular), var(--glass-bg)',
                  boxShadow: item.read ? 'none' : 'var(--shadow-xs)',
                  transition: 'all var(--duration-fast) var(--ease-fluid)',
                }}
              >
                <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start' }}>
                  <span
                    className="history-icon"
                    aria-hidden="true"
                    style={{
                      fontSize: 'var(--text-lg)',
                      color: item.type === 'success' ? 'var(--color-success)' :
                             item.type === 'warning' ? 'var(--color-warning)' :
                             item.type === 'error' ? 'var(--color-danger)' :
                             'var(--color-accent)',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    {notificationIcon(item.type)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 'var(--text-sm)' }}>{item.title}</strong>
                      <span
                        className="history-category"
                        style={{
                          fontSize: 'var(--text-xs)',
                          padding: '1px var(--space-2)',
                          borderRadius: '999px',
                          background: 'var(--color-bg-muted)',
                          color: categoryColor(item.category ?? 'general'),
                          fontWeight: 600,
                          textTransform: 'uppercase',
                        }}
                      >
                        {categoryLabel(item.category ?? 'general')}
                      </span>
                      {item.priority === 'critical' && (
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-danger)', fontWeight: 700 }}>🔴 Crítico</span>
                      )}
                      {item.priority === 'high' && (
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-warning)', fontWeight: 700 }}>🟠 Alta</span>
                      )}
                    </div>
                    {item.message && (
                      <p style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', lineHeight: 'var(--leading-relaxed)' }}>
                        {item.message}
                      </p>
                    )}
                    <div style={{ marginTop: 'var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}>
                      {new Date(item.createdAt).toLocaleString('es-GT')}
                      {item.projectId && ` · Proyecto: ${item.projectId}`}
                      {item.moduleId && ` · Módulo: ${item.moduleId}`}
                    </div>
                    {item.actionUrl && (
                      <button
                        type="button"
                        className="toast-action"
                        style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-xs)' }}
                        onClick={() => onNavigate(item.actionUrl, item.id)}
                      >
                        Ir al módulo
                      </button>
                    )}
                    {item.actions && item.actions.length > 0 && (
                      <div style={{ marginTop: 'var(--space-2)', display: 'flex', gap: 'var(--space-1)' }}>
                        {item.actions.map((action) => (
                          <button
                            key={action.label}
                            type="button"
                            className="toast-action"
                            style={{ fontSize: 'var(--text-xs)' }}
                            onClick={() => onActionClick(action, item.id)}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    {!item.read && (
                      <button
                        type="button"
                        className="toast-action"
                        style={{ padding: 'var(--space-1) var(--space-2)', fontSize: 'var(--text-xs)' }}
                        onClick={() => onMarkRead(item.id)}
                      >
                        Marcar leída
                      </button>
                    )}
                    <button
                      type="button"
                      className="toast-close"
                      aria-label="Eliminar notificación"
                      onClick={() => onDismiss(item.id)}
                      style={{ padding: 'var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  )
}

export default function NotificationCenter() {
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [filterCategory, setFilterCategory] = useState<NotificationCategory | 'all'>('all')
  const [userId, setUserId] = useState<string>('')
  const historyLoadedRef = useRef(false)

  // Cargar userId desde sesión interna
  useEffect(() => {
    try {
      const session = localStorage.getItem('wmconstruapp:session')
      if (session) {
        const parsed = JSON.parse(session)
        if (parsed?.uid) setUserId(parsed.uid)
      }
    } catch {}
  }, [])

  // Cargar historial al montar y cuando cambia userId
  useEffect(() => {
    if (userId && !historyLoadedRef.current) {
      const history = loadNotificationHistory(userId)
      setItems(history)
      historyLoadedRef.current = true
    }
  }, [userId])

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id))
    if (userId) removeFromHistory(userId, id)
  }, [userId])

  const handleMarkRead = useCallback((id: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, read: true } : item
      )
    )
    if (userId) markAsRead(userId, id)
  }, [userId])

  const handleMarkAllRead = useCallback(() => {
    setItems((current) => current.map((item) => ({ ...item, read: true })))
    if (userId) markAllAsRead(userId)
  }, [userId])

  const handleActionClick = useCallback((action: NotificationAction | undefined, notificationId: string) => {
    if (action?.onClick) action.onClick()
    if (userId) markAsRead(userId, notificationId)
    dismiss(notificationId)
  }, [userId, dismiss])

  const handleNavigate = useCallback((url: string | undefined, notificationId: string) => {
    if (url) {
      navigate(url)
    }
    if (userId) markAsRead(userId, notificationId)
    dismiss(notificationId)
  }, [navigate, userId, dismiss])

  // Suscripción al bus de notificaciones.
  useEffect(() => {
    return subscribeNotifications((notification) => {
      setItems((current) =>
        current.some((item) => item.id === notification.id)
          ? current
          : [...current, notification],
      )
      if (userId) {
        const history = loadNotificationHistory(userId)
        if (!history.some((h) => h.id === notification.id)) {
          history.push(notification)
          saveNotificationHistory(userId, history)
        }
      }
      if (!notification.persistent) {
        const timeout = notification.timeout ?? 5000
        window.setTimeout(() => dismiss(notification.id), timeout)
      }
    })
  }, [dismiss, userId])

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
        category: 'system',
        priority: 'high',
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
        category: 'system',
        priority: 'high',
      })
    }
    const handleOnline = () => {
      setItems((current) => current.filter((item) => item.id !== 'offline'))
      pushNotification({
        type: 'success',
        title: 'Conexión restablecida',
        message: 'Puedes continuar trabajando con normalidad.',
        category: 'system',
        priority: 'normal',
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

  const toastItems = items.filter((item) => !item.persistent && item.priority !== 'high' && item.priority !== 'critical')

  return (
    <>
      {/* Toasts emergentes (no persistentes ni de alta prioridad en historial) */}
      <div className="notification-center" role="region" aria-label="Notificaciones" aria-live="polite">
        {toastItems.map((item) => (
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

      {/* Botón flotante para historial */}
      <button
        className="notification-history-toggle"
        onClick={() => setShowHistory(!showHistory)}
        aria-label={showHistory ? 'Cerrar historial' : `Ver historial (${items.filter(i => !i.read).length} no leídas)`}
        style={{
          position: 'fixed',
          bottom: 'var(--space-5)',
          right: 'var(--space-5)',
          zIndex: 999,
          padding: 'var(--space-3) var(--space-4)',
          borderRadius: '999px',
          border: '1px solid var(--glass-border)',
          background: 'var(--glass-granular), var(--glass-bg)',
          boxShadow: 'var(--shadow-lg)',
          backdropFilter: 'blur(var(--glass-blur))',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          fontSize: 'var(--text-sm)',
          fontWeight: 600,
          color: 'var(--color-text)',
          cursor: 'pointer',
        }}
      >
        <span aria-hidden="true">🔔</span>
        <span>{showHistory ? 'Cerrar' : items.filter(i => !i.read).length > 0 ? `${items.filter(i => !i.read).length} nuevas` : 'Historial'}</span>
      </button>

      {/* Panel de historial */}
      {showHistory && (
        <HistoryList
          items={items}
          filterCategory={filterCategory}
          onFilterChange={setFilterCategory}
          onDismiss={dismiss}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onNavigate={handleNavigate}
          onActionClick={handleActionClick}
          userId={userId}
        />
      )}
    </>
  )
}