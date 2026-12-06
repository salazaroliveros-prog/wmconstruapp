# wmconstruapp

Aplicación React con Vite, autenticación de Firebase y datos en Cloud Firestore.

## Desarrollo local

1. Instala Node.js 22 o superior y ejecuta `npm ci`.
2. Copia `.env.example` a `.env.local` y completa la configuración web del proyecto Firebase.
3. Ejecuta `npm run dev`.

Antes de publicar, ejecuta `npm run typecheck`, `npm test -- --run` y `npm run build`.

## GitHub Pages

En la configuración del repositorio, añade estos Actions secrets: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` y `VITE_FIREBASE_APP_ID`. `VITE_FIREBASE_MEASUREMENT_ID` es opcional. El workflow valida las variables obligatorias y publica el artefacto con GitHub Pages.

Configura Pages para desplegar desde GitHub Actions. Las credenciales de Firebase Web forman parte del bundle del navegador; protege los datos mediante reglas de Firestore y restricciones de API. Nunca pongas credenciales privadas de Firebase Admin en variables `VITE_*`.
