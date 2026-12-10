/**
 * Lógica PWA: instalación y actualización de la aplicación.
 * - Detecta el evento `beforeinstallprompt` para ofrecer instalación.
 * - Registra el Service Worker y detecta nuevas versiones.
 * - Permite aplicar la actualización (recarga para tomar los nuevos assets).
 */
import { pushNotification } from './notifications'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** ¿La app se está ejecutando en modo instalado (standalone)? */
export const isStandalone = (): boolean => {
  if (typeof window === 'undefined') return false
  const displayMode = window.matchMedia?.('(display-mode: standalone)').matches ?? false
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true
  return displayMode || iosStandalone
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null
let updateAvailable = false

/** Observa el evento de instalación y notifica al usuario. Devuelve cleanup. */
export const watchInstallPrompt = (): (() => void) => {
  const handleBeforeInstall = (event: Event) => {
    event.preventDefault()
    deferredInstallPrompt = event as BeforeInstallPromptEvent
    if (isStandalone()) return
    pushNotification({
      type: 'info',
      title: '📱 Instala wmconstruapp',
      message: 'Agrega la app a tu pantalla de inicio para acceso rápido y funcionamiento sin conexión.',
      persistent: true,
      actions: [
        {
          label: 'Instalar ahora',
          onClick: () => {
            void promptInstall()
          },
        },
        {
          label: 'Más tarde',
          onClick: () => {
            // Cerrar notificación sin acción
          },
        },
      ],
    })
  }

  const handleInstalled = () => {
    deferredInstallPrompt = null
    pushNotification({
      type: 'success',
      title: '✅ App instalada',
      message: 'wmconstruapp se agregó exitosamente a tu dispositivo.',
    })
  }

  window.addEventListener('beforeinstallprompt', handleBeforeInstall)
  window.addEventListener('appinstalled', handleInstalled)
  return () => {
    window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
    window.removeEventListener('appinstalled', handleInstalled)
  }
}

/** Muestra el diálogo nativo de instalación. */
export const promptInstall = async (): Promise<void> => {
  if (!deferredInstallPrompt) {
    pushNotification({
      type: 'info',
      title: 'Instalación manual',
      message: 'Usa el menú de tu navegador y elige "Agregar a pantalla de inicio" o "Instalar app".',
    })
    return
  }
  const promptEvent = deferredInstallPrompt
  deferredInstallPrompt = null
  await promptEvent.prompt()
  const choice = await promptEvent.userChoice
  if (choice.outcome === 'accepted') {
    pushNotification({
      type: 'success',
      title: 'Instalación iniciada',
      message: 'Finaliza la instalación en tu dispositivo.',
    })
  }
}

let swRegistered = false

/**
 * Registra el Service Worker y notifica cuando hay una nueva versión disponible.
 * `onUpdateAvailable` se invoca al detectar una actualización instalada.
 */
export const registerServiceWorker = (onUpdateAvailable: () => void): void => {
  if (swRegistered || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  swRegistered = true

  let hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      updateAvailable = true
      onUpdateAvailable()
    } else {
      // Primera instalación del SW (la página pasa a estar controlada).
      hadController = true
    }
  })

  const swUrl = new URL('service-worker.js', document.baseURI).toString()
  navigator.serviceWorker
    .register(swUrl)
    .then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing
        if (!worker) return
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            updateAvailable = true
            onUpdateAvailable()
          }
        })
      })
    })
    .catch((error) => {
      console.error('Service Worker registration failed:', error)
    })
}

/** Verifica si hay una actualización disponible */
export const hasUpdateAvailable = (): boolean => updateAvailable

/** Muestra notificación de actualización disponible */
export const showUpdateNotification = (): void => {
  if (!updateAvailable) return
  pushNotification({
    type: 'warning',
    title: '🔄 Nueva versión disponible',
    message: 'Hay una actualización de wmconstruapp lista para instalar.',
    persistent: true,
    actions: [
      {
        label: 'Actualizar ahora',
        onClick: () => {
          applyUpdate()
        },
      },
      {
        label: 'Más tarde',
        onClick: () => {
          // La notificación se cerrará pero la actualización seguirá disponible
        },
      },
    ],
  })
}

/** Aplica la actualización recargando la página (el SW ya toma el control). */
export const applyUpdate = (): void => {
  pushNotification({
    type: 'info',
    title: 'Actualizando...',
    message: 'La aplicación se recargará con la nueva versión.',
  })
  setTimeout(() => {
    window.location.reload()
  }, 1000)
}