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

GitHub Pages sirve la **raíz compilada** (modo legacy): el `index.html` de la raíz y la
carpeta `assets/` son la build de producción. El template fuente de Vite vive en
`index.template.html`.

- `npm run build` → genera `dist/` (para preview/testing).
- `npm run build:legacy` → además copia la build a la raíz (lo que publica Pages).

Tras cambiar código, ejecuta `npm run build:legacy` y sube los archivos generados
(`index.html`, `assets/`, `manifest.json`, `service-worker.js`). Si se usa Firebase,
añade los secrets `VITE_FIREBASE_*` en el repositorio.