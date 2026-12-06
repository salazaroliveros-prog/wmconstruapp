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
 * Devuelve la sesión actual de Firebase Auth de forma síncrona.
 * Retorna null si no hay usuario autenticado o Firebase no está configurado.
 */
export const getInternalSession = (): InternalUser | null => {
  if (typeof window === 'undefined') return null
  try {
    const auth = getAuthInstance()
    if (!auth) return null
    const user = auth.currentUser
    if (!user) return null
    return {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || user.email || '',
    }
  } catch {
    return null
  }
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
  if (!auth) {
    throw new Error('Firebase no está configurado. No se puede autenticar.')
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
  if (!auth) return
  await signOut(auth)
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
    callback(null)
    return () => {}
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

