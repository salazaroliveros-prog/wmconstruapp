// Copies the compiled site from dist/ to the repository root.
// GitHub Pages is configured in "legacy" mode (serves the branch root), so the
// root must contain the compiled index.html + assets. The Vite source template
// lives in index.template.html and is never overwritten.
import { cpSync, existsSync, rmSync } from 'node:fs'

if (!existsSync('dist/index.html')) {
  console.error('sync-root: dist/index.html not found. Run "npm run build" first.')
  process.exit(1)
}

// Recreate root assets/ from the fresh build (avoid stale hashed files).
rmSync('assets', { recursive: true, force: true })
cpSync('dist/assets', 'assets', { recursive: true })
cpSync('dist/index.html', 'index.html')
cpSync('dist/manifest.json', 'manifest.json')
cpSync('dist/service-worker.js', 'service-worker.js')

console.log('sync-root: dist/ -> repository root (legacy GitHub Pages)')