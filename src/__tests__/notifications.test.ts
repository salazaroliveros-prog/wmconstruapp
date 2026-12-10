import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  subscribeNotifications,
  pushNotification,
  notificationIcon,
  type AppNotification,
} from '../lib/notifications'
import { isStandalone, applyUpdate } from '../lib/pwa'

describe('lib/notifications (pub/sub)', () => {
  const unsubscribers: Array<() => void> = []

  afterEach(() => {
    while (unsubscribers.length) unsubscribers.pop()?.()
  })

  it('entrega la notificación a todos los listeners', () => {
    const receivedA: AppNotification[] = []
    const receivedB: AppNotification[] = []
    unsubscribers.push(subscribeNotifications((n) => receivedA.push(n)))
    unsubscribers.push(subscribeNotifications((n) => receivedB.push(n)))

    const id = pushNotification({ type: 'success', title: 'Guardado' })

    expect(id).toMatch(/^notif-/)
    expect(receivedA).toHaveLength(1)
    expect(receivedB).toHaveLength(1)
    expect(receivedA[0].title).toBe('Guardado')
    expect(receivedA[0].type).toBe('success')
    expect(typeof receivedA[0].createdAt).toBe('number')
  })

  it('respeta un id explícito y conserva las acciones', () => {
    const received: AppNotification[] = []
    unsubscribers.push(subscribeNotifications((n) => received.push(n)))

    const action = { label: 'Actualizar', onClick: () => undefined }
    const id = pushNotification({
      id: 'update-available',
      type: 'info',
      title: 'Actualización disponible',
      persistent: true,
      actions: [action],
    })

    expect(id).toBe('update-available')
    expect(received[0].id).toBe('update-available')
    expect(received[0].persistent).toBe(true)
    expect(received[0].actions?.[0].label).toBe('Actualizar')
  })

  it('al desuscribir deja de recibir notificaciones', () => {
    const received: AppNotification[] = []
    const unsubscribe = subscribeNotifications((n) => received.push(n))

    pushNotification({ type: 'info', title: 'Uno' })
    unsubscribe()
    pushNotification({ type: 'info', title: 'Dos' })

    expect(received.map((n) => n.title)).toEqual(['Uno'])
  })

  it('genera iconos por variante', () => {
    expect(notificationIcon('success')).toBe('✓')
    expect(notificationIcon('warning')).toBe('⚠')
    expect(notificationIcon('error')).toBe('✕')
    expect(notificationIcon('info')).toBe('ℹ')
  })
})

describe('lib/pwa', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('detecta modo standalone por display-mode', () => {
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({ matches: query.includes('standalone') }),
      navigator: {},
    })
    expect(isStandalone()).toBe(true)
  })

  it('detecta modo standalone en iOS (navigator.standalone)', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
    })
    expect(isStandalone()).toBe(true)
  })

  it('no está en standalone cuando no aplica ninguno', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
      navigator: {},
    })
    expect(isStandalone()).toBe(false)
  })

  it('applyUpdate recarga la página', () => {
    vi.useFakeTimers()
    const reload = vi.fn()
    vi.stubGlobal('window', { location: { reload } })
    applyUpdate()
    vi.advanceTimersByTime(1100)
    expect(reload).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})