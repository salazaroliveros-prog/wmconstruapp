/*
 * Service Worker for wmconstruapp PWA functionality.
 * Da servicio al caparazón de la aplicación (index.html) bajo la ruta base de GitHub Pages.
 * Las rutas de los archivos en caché son relativas a la ubicación del service worker.
 */

const CACHE_NAME = 'wmconstruapp-shell-v1';
const SHELL_URLS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.filter((cache) => cache !== CACHE_NAME).map((cache) => caches.delete(cache))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
