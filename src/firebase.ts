import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import {
  initializeFirestore,
  getFirestore,
  type Firestore,
  type FirestoreSettings,
  enableIndexedDbPersistence,
} from 'firebase/firestore'

/**
 * Variables de entorno requeridas para conectar con Firebase.
 * Copia .env.example a .env.local y rellena los valores de tu proyecto Firebase.
 */
const requiredEnvKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

// Opcional: Storage bucket (solo para planes Blaze con Firebase Storage habilitado)
// const optionalEnvKeys = ['VITE_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_MEASUREMENT_ID'] as const

const envValue = (key: string): string | undefined =>
  import.meta.env[key] || undefined

const isFirebaseConfigured = (): boolean =>
  requiredEnvKeys.every((key) => {
    const value = envValue(key)
    return Boolean(
      value &&
        value.trim() !== '' &&
        !value.toLowerCase().includes('tu_') &&
        !value.toLowerCase().includes('tu-') &&
        !value.toLowerCase().includes('placeholder')
    )
  })

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null

// Configuración de Firestore con reintentos exponenciales para errores transitorios
const firestoreSettings: FirestoreSettings = {
  cacheSizeBytes: 40 * 1024 * 1024, // 40 MB cache
  // Configuración de reintentos automáticos (SDK v9+ usa gRPC con backoff exponencial nativo)
  // Se pueden ajustar via variables de entorno si se necesita
}

/**
 * Inicializa la app de Firebase si aún no se ha inicializado.
 * Lanza un error descriptivo si faltan las variables de entorno.
 */
export const initializeFirebase = (): { app: FirebaseApp; auth: Auth; db: Firestore } => {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase no está configurado. Copia .env.example a .env.local y rellena las variables VITE_FIREBASE_* ' +
        'con los valores de tu proyecto Firebase (Console > Configuración del proyecto > Tus aplicaciones).'
    )
  }

  if (!app) {
    app = initializeApp({
      apiKey: envValue('VITE_FIREBASE_API_KEY')!,
      authDomain: envValue('VITE_FIREBASE_AUTH_DOMAIN')!,
      projectId: envValue('VITE_FIREBASE_PROJECT_ID')!,
      // storageBucket: opcional, solo para planes Blaze con Firebase Storage
      // storageBucket: envValue('VITE_FIREBASE_STORAGE_BUCKET') || undefined,
      messagingSenderId: envValue('VITE_FIREBASE_MESSAGING_SENDER_ID')!,
      appId: envValue('VITE_FIREBASE_APP_ID')!,
      measurementId: envValue('VITE_FIREBASE_MEASUREMENT_ID') || undefined,
    })
    auth = getAuth(app)
    // Usar initializeFirestore para aplicar settings al crear la instancia
    db = initializeFirestore(app, firestoreSettings)

    // Persistencia offline (localCache / IndexedDB): permite leer y escribir
    // sin conexión y sincroniza al recuperar la red. Se lanza sin bloquear la
    // inicialización síncrona; se ignora si el entorno no lo soporta o si otra
    // pestaña ya tiene la persistencia activa.
    void enableIndexedDbPersistence(db).catch(() => {
      // Persistencia no disponible; la app sigue funcionando solo en línea.
    })
  }

  return { app: app!, auth: auth!, db: db! }
}

/**
 * Devuelve la instancia de Auth, inicializando Firebase si es necesario.
 * Retorna null si Firebase no está configurado (modo degradado sin Firebase).
 */
export const getAuthInstance = (): Auth | null => {
  if (!auth) {
    try {
      const { auth: authInstance } = initializeFirebase()
      auth = authInstance
    } catch {
      return null
    }
  }
  return auth
}

/**
 * Devuelve la instancia de Firestore, inicializando Firebase si es necesario.
 * Retorna null si Firebase no está configurado (modo degradado sin Firebase).
 */
export const getDbInstance = (): Firestore | null => {
  if (!db) {
    try {
      const { db: dbInstance } = initializeFirebase()
      db = dbInstance
    } catch {
      return null
    }
  }
  return db
}

export { isFirebaseConfigured }
