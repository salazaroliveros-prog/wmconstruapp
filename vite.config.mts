import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const basePath = (process.env.VITE_BASE_PATH || '/').replace(/\/$/, '') + '/'

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: false,
      manifest: {
        id: basePath,
        name: 'wmconstruapp | Gestión de Proyectos',
        short_name: 'wmconstruapp',
        description: 'Aplicación de gestión de proyectos de construcción',
        lang: 'es',
        dir: 'ltr',
        start_url: basePath === '/' ? './' : basePath,
        scope: basePath === '/' ? './' : basePath,
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        background_color: '#0b1016',
        theme_color: '#e3a81c',
        orientation: 'portrait-primary',
        categories: ['business', 'productivity'],
        prefer_related_applications: false,
        icons: [
          {
            src: 'logotipo.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'logotipo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'logotipo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json,webmanifest}'],
        globIgnores: ['**/logo.png', '**/index.template.html'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/firestore\.googleapis\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'firestore-cache',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 }, // 24h
              networkTimeoutSeconds: 10,
            },
          },
          {
            urlPattern: /^https:\/\/identitytoolkit\.googleapis\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'auth-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 }, // 24h
              networkTimeoutSeconds: 10,
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, // 1 year
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, // 1 year
            },
          },
        ],
        navigateFallback: './index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/__/],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  // GitHub Pages sirve desde la raíz del sitio. Override con VITE_BASE_PATH si se despliega bajo una ruta distinta.
  base: process.env.VITE_BASE_PATH || '/',
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      // The HTML template lives in index.template.html so the repository root
      // can hold the compiled index.html that legacy GitHub Pages serves.
      input: 'index.template.html',
      output: {
        assetFileNames: 'assets/[name]-[hash][extname]',
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/index-[hash].js',
        // Code-splitting: separa librerías pesadas y módulos grandes del chunk
        // principal para reducir el tamaño de la carga inicial.
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (/firebase/.test(id)) return 'vendor-firebase'
            if (/react|react-dom|react-router-dom/.test(id)) return 'vendor-react'
            return 'vendor'
          }
          if (/src\/ai\//.test(id)) return 'chunk-ai'
          if (/\/src\/components\/charts\//.test(id) || /InlineChart/.test(id)) return 'chunk-charts'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
  },
}))
