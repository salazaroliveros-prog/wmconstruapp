/*
 * Service Worker for wmconstruapp PWA functionality.
 * Da servicio al caparazón de la aplicación (index.html) bajo la ruta base de GitHub Pages.
 * Las rutas de los archivos en caché son relativas a la ubicación del service worker.
 */

const CACHE_NAME = 'wmconstruapp-shell-v6';
const SHELL_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './favicon-16.png',
];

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

  const request = event.request;

  // Navegaciones: red primero para recibir siempre la última versión del shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Recursos estáticos (assets con hash): caché primero.
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});