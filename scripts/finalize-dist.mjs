// Vite emits dist/index.template.html (because that is the build input).
// GitHub Pages (and preview) expect dist/index.html, so rename it here.
// Also copy .nojekyll to disable Jekyll processing on GitHub Pages.
// Copy PWA icons to assets/ so secondary manifest relative paths work.
import { copyFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'

const src = 'dist/index.template.html'
const dest = 'dist/index.html'

if (existsSync(src)) {
  renameSync(src, dest)
  console.log(`finalize-dist: ${src} -> ${dest}`)
} else if (!existsSync(dest)) {
  console.error('finalize-dist: neither dist/index.template.html nor dist/index.html exists')
  process.exitCode = 1
}

// Copy .nojekyll to prevent GitHub Pages from running Jekyll
const nojekyllSrc = '.nojekyll'
const nojekyllDest = 'dist/.nojekyll'
if (existsSync(nojekyllSrc)) {
  copyFileSync(nojekyllSrc, nojekyllDest)
  console.log(`finalize-dist: ${nojekyllSrc} -> ${nojekyllDest}`)
}

// Copy PWA icons to assets/ for secondary manifest (manifest-*.json) relative paths
const icons = ['icon-192.png', 'icon-512.png', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'logotipo.png']
const assetsDir = 'dist/assets'
if (!existsSync(assetsDir)) {
  mkdirSync(assetsDir, { recursive: true })
}
for (const icon of icons) {
  const iconSrc = `dist/${icon}`
  const iconDest = `dist/assets/${icon}`
  if (existsSync(iconSrc)) {
    copyFileSync(iconSrc, iconDest)
    console.log(`finalize-dist: ${iconSrc} -> ${iconDest}`)
  }
}