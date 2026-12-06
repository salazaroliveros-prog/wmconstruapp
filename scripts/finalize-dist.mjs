// Vite emits dist/index.template.html (because that is the build input).
// GitHub Pages (and preview) expect dist/index.html, so rename it here.
import { existsSync, renameSync } from 'node:fs'

const src = 'dist/index.template.html'
const dest = 'dist/index.html'

if (existsSync(src)) {
  renameSync(src, dest)
  console.log(`finalize-dist: ${src} -> ${dest}`)
} else if (!existsSync(dest)) {
  console.error('finalize-dist: neither dist/index.template.html nor dist/index.html exists')
  process.exitCode = 1
}