import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // GitHub Pages project site is served under /wmconstruapp/.
  // Override with VITE_BASE_PATH when deploying to a different path.
  base: process.env.VITE_BASE_PATH || '/wmconstruapp/',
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
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
  },
})