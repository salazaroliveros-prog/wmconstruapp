# wmconstruapp

Aplicación de gestión de proyectos de construcción (React + Vite + TypeScript).

## Modos de datos

- **Modo local (por defecto):** no requiere servidor. Las cuentas de usuario (con
  contraseña hasheada con SHA-256 + salt) y los registros de cada módulo se guardan
  en el `localStorage` del navegador. Es el modo activo en GitHub Pages.
- **Modo Firebase (opcional):** si se configuran las variables `VITE_FIREBASE_*`,
  la autenticación y los datos usan Firebase Auth y Cloud Firestore.

## Desarrollo local

1. Instala Node.js 22 o superior y ejecuta `npm ci`.
2. Ejecuta `npm run dev`.
3. (Opcional) Para usar Firebase, copia `.env.example` a `.env.local` y completa los
   valores del proyecto.

## Verificación

Ejecuta `npm run validate` (typecheck + tests unitarios + stylelint + build) y
`npm run test:e2e` (pruebas de navegador con Playwright).

## GitHub Pages

La app se sirve bajo la ruta base `/wmconstruapp/` (definida en `vite.config.mts`).
El workflow `.github/workflows/deploy.yml` compila y publica el sitio desde la rama
`main`. Si se usa Firebase, añade los secrets `VITE_FIREBASE_*` en el repositorio.