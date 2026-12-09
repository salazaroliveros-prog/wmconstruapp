import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth'
import { getAuthInstance } from '../firebase'
import { hashWithSalt, randomSalt } from './hash'
import { SESSION_CHANGE_EVENT } from '../lib/events'

export interface InternalUser {
  uid: string
  email: string
  displayName: string
  rol: RolUsuario
}

export type RolUsuario =
  | 'RESIDENTE'
  | 'PRESUPUESTADOR'
  | 'CONTABILIDAD'
  | 'GERENCIA'

export const ROLES_USUARIO: RolUsuario[] = [
  'RESIDENTE',
  'PRESUPUESTADOR',
  'CONTABILIDAD',
  'GERENCIA',
]

export const ROL_LABELS: Record<RolUsuario, string> = {
  RESIDENTE: 'Residente de Obra',
  PRESUPUESTADOR: 'Presupuestador',
  CONTABILIDAD: 'Contabilidad',
  GERENCIA: 'Gerencia',
}

interface LocalAccount {
  salt: string
  hash: string
  displayName: string
  rol: RolUsuario
  createdAt: string
}

/**
 * Clave de almacenamiento local para la sesión de respaldo cuando Firebase no está configurado.
 */
export const LOCAL_SESSION_KEY = 'wmconstruapp:session'

/**
 * Clave de almacenamiento local para las cuentas registradas en modo local.
 * Las contraseñas se guardan como hash con salt (nunca en texto plano).
 */
export const LOCAL_ACCOUNTS_KEY = 'wmconstruapp:accounts'

/**
 * Evento que notifica cambios de sesión en el modo local (misma pestaña).
 * Definido en ../lib/events.ts para evitar duplicidad.
 */

const readLocalAccounts = (): Record<string, LocalAccount> => {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    // Migración: cuentas sin rol reciben RESIDENTE por defecto
    const migrado: Record<string, LocalAccount> = {}
    for (const [email, cuenta] of Object.entries(parsed as Record<string, unknown>)) {
      const c = cuenta as Record<string, unknown>
      migrado[email] = {
        salt: String(c.salt ?? ''),
        hash: String(c.hash ?? ''),
        displayName: String(c.displayName ?? email),
        rol: (c.rol as RolUsuario) ?? 'RESIDENTE',
        createdAt: String(c.createdAt ?? new Date().toISOString()),
      }
    }
    return migrado
  } catch {
    return {}
  }
}

const writeLocalAccounts = (accounts: Record<string, LocalAccount>): void => {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts))
}

const persistLocalSession = (user: InternalUser): InternalUser => {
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
          rol: (user as any).rol ?? 'RESIDENTE',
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
 * Registra una cuenta nueva.
 * - Con Firebase: crea el usuario en Firebase Auth.
 * - Sin Firebase: crea una cuenta local con contraseña hasheada (SHA-256 + salt).
 * Inicia sesión automáticamente tras el registro.
 */
export const registerInternalAccount = async (
  email: string,
  password: string,
  rol: RolUsuario = 'RESIDENTE',
): Promise<InternalUser> => {
  const normalizedEmail = normalizeEmail(email)
  validateCredentials(normalizedEmail, password)

  const auth = getAuthInstance()

  if (auth) {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, password)
      const user = userCredential.user
      return {
        uid: user.uid,
        email: user.email || normalizedEmail,
        displayName: user.displayName || normalizedEmail.split('@')[0],
        rol,
      }
    } catch (error: any) {
      throw new Error(getFirebaseErrorMessage(error))
    }
  }

  // Modo local: almacenar cuenta con hash + salt.
  const accounts = readLocalAccounts()
  if (accounts[normalizedEmail]) {
    throw new Error('Este correo ya está registrado. Inicia sesión.')
  }
  const salt = randomSalt()
  const displayName = normalizedEmail.split('@')[0]
  accounts[normalizedEmail] = {
    salt,
    hash: hashWithSalt(password, salt),
    displayName,
    rol,
    createdAt: new Date().toISOString(),
  }
  try {
    writeLocalAccounts(accounts)
  } catch {
    throw new Error('No se pudo guardar la cuenta. Revisa el almacenamiento del navegador.')
  }
  return persistLocalSession({
    uid: `local-${normalizedEmail}`,
    email: normalizedEmail,
    displayName,
    rol,
  })
}

/**
 * Inicia sesión con correo y contraseña.
 * - Con Firebase: valida contra Firebase Auth.
 * - Sin Firebase: valida contra las cuentas locales registradas (hash con salt).
 */
export const createInternalSession = async (
  email: string,
  password: string
): Promise<InternalUser> => {
  const normalizedEmail = normalizeEmail(email)
  validateCredentials(normalizedEmail, password)

  const auth = getAuthInstance()

  if (auth) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password)
      const user = userCredential.user
      return {
        uid: user.uid,
        email: user.email || normalizedEmail,
        displayName: user.displayName || normalizedEmail.split('@')[0],
        rol: (user as any).rol ?? 'RESIDENTE',
      }
    } catch (error: any) {
      throw new Error(getFirebaseErrorMessage(error))
    }
  }

  // Modo local: validar credenciales contra la cuenta registrada.
  const accounts = readLocalAccounts()
  const account = accounts[normalizedEmail]
  if (!account) {
    throw new Error('No existe una cuenta con este correo. Crea una cuenta primero.')
  }
  if (hashWithSalt(password, account.salt) !== account.hash) {
    throw new Error('Correo o contraseña incorrectos.')
  }
  return persistLocalSession({
    uid: `local-${normalizedEmail}`,
    email: normalizedEmail,
    displayName: account.displayName || normalizedEmail.split('@')[0],
    rol: account.rol,
  })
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
        rol: (firebaseUser as any).rol ?? 'RESIDENTE',
      })
    } else {
      callback(null)
    }
  })
  return unsubscribe
}

const normalizeEmail = (email: string): string => email.trim().toLowerCase()

const validateCredentials = (email: string, password: string): void => {
  if (!email || !password.trim()) {
    throw new Error('Correo y contraseña son requeridos.')
  }
  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.')
  }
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