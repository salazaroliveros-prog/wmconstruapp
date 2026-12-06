import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth'
import { getAuthInstance } from '../firebase'

export interface InternalUser {
  uid: string
  email: string
  displayName: string
}

/**
 * Clave de almacenamiento local para la sesión de respaldo cuando Firebase no está configurado.
 */
export const LOCAL_SESSION_KEY = 'wmconstruapp:session'

/**
 * Evento que notifica cambios de sesión en el modo local (misma pestaña).
 */
export const SESSION_CHANGE_EVENT = 'wmconstruapp:session-change'

/**
 * Devuelve la sesión actual de Firebase Auth de forma síncrona.
 * Cuando Firebase no está configurado, recupera la sesión de respaldo guardada en localStorage.
 */
export const getInternalSession = (): InternalUser | null => {
  if (typeof window === 'undefined') return null
  try {
    const auth = getAuthInstance()
    if (auth) {
      const user = auth.currentUser
      if (user) {
        return {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email || '',
        }
      }
    }
  } catch {
    // Firebase no disponible; se continúa con el respaldo local.
  }

  // Respaldo de almacenamiento local cuando Firebase no está configurado.
  try {
    const stored = localStorage.getItem(LOCAL_SESSION_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (parsed && typeof parsed.uid === 'string' && typeof parsed.email === 'string') {
        return parsed as InternalUser
      }
    }
  } catch {
    return null
  }
  return null
}

/**
 * Inicia sesión con correo y contraseña en Firebase Auth.
 * Si el usuario no existe, lo crea automáticamente (registro e inicio unificados).
 */
export const createInternalSession = async (
  email: string,
  password: string
): Promise<InternalUser> => {
  if (!email.trim() || !password.trim()) {
    throw new Error('Correo y contraseña son requeridos.')
  }

  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.')
  }

  const normalizedEmail = email.trim().toLowerCase()
  const auth = getAuthInstance()

  // Firebase no configurado: crear sesión de respaldo en localStorage.
  if (!auth) {
    const user: InternalUser = {
      uid: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      email: normalizedEmail,
      displayName: normalizedEmail.split('@')[0],
    }
    try {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user))
    } catch {
      throw new Error('No se pudo guardar la sesión local. Revisa el almacenamiento del navegador.')
    }
    try {
      window.dispatchEvent(new Event(SESSION_CHANGE_EVENT))
    } catch {
      // El entorno no permite enviar eventos; la sesión sigue válida.
    }
    return user
  }

  let userCredential: any
  try {
    userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password)
  } catch (error: any) {
    // Si el usuario no existe, intentar crearlo
    if (error?.code === 'auth/user-not-found') {
      try {
        userCredential = await createUserWithEmailAndPassword(
          auth,
          normalizedEmail,
          password
        )
      } catch (createError: any) {
        throw new Error(getFirebaseErrorMessage(createError))
      }
    } else {
      throw new Error(getFirebaseErrorMessage(error))
    }
  }

  const user = userCredential.user
  return {
    uid: user.uid,
    email: user.email || normalizedEmail,
    displayName: user.displayName || normalizedEmail.split('@')[0],
  }
}

/**
 * Cierra la sesión de Firebase Auth.
 */
export const clearInternalSession = async (): Promise<void> => {
  const auth = getAuthInstance()
  if (auth) {
    await signOut(auth)
  }
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY)
  } catch {
    // El almacenamiento local no está disponible; se ignora.
  }
  try {
    window.dispatchEvent(new Event(SESSION_CHANGE_EVENT))
  } catch {
    // El entorno no permite enviar eventos.
  }
}

/**
 * Se suscribe a los cambios de estado de autenticación de Firebase.
 * Devuelve una función para cancelar la suscripción.
 */
export const onInternalSessionChange = (
  callback: (user: InternalUser | null) => void
): (() => void) => {
  const auth = getAuthInstance()
  if (!auth) {
    // Modo sin Firebase: notificar la sesión de respaldo actual y escuchar cambios locales.
    callback(getInternalSession())
    const handleChange = () => callback(getInternalSession())
    window.addEventListener(SESSION_CHANGE_EVENT, handleChange)
    return () => window.removeEventListener(SESSION_CHANGE_EVENT, handleChange)
  }
  const unsubscribe = onAuthStateChanged(auth, (firebaseUser: User | null) => {
    if (firebaseUser) {
      callback({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || firebaseUser.email || '',
      })
    } else {
      callback(null)
    }
  })
  return unsubscribe
}

const getFirebaseErrorMessage = (error: any): string => {
  switch (error?.code) {
    case 'auth/user-not-found':
      return 'No existe una cuenta con este correo.'
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Correo o contraseña incorrectos.'
    case 'auth/email-already-in-use':
      return 'Este correo ya está registrado.'
    case 'auth/weak-password':
      return 'La contraseña es demasiado débil (mínimo 6 caracteres).'
    case 'auth/invalid-email':
      return 'Correo electrónico no válido.'
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Intenta más tarde.'
    case 'auth/network-request-failed':
      return 'Error de conexión. Revisa tu conexión a internet.'
    default:
      return error?.message || 'No fue posible iniciar la sesión.'
  }
}

