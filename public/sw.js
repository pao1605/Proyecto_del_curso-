
importScripts('/src/js/idb.js');
importScripts('/src/js/utility.js');

// ========================================
// CONFIGURACIÓN DE CACHÉ
// ========================================

var CACHE_STATIC_NAME = 'static-v17';
var CACHE_DYNAMIC_NAME = 'dynamic-v13';

var STATIC_FILES = [
  '/',
  '/index.html',
  '/offline.html',

  // PWA
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',

  // JavaScript
  '/src/js/app.js',
  '/src/js/feed.js',
  '/src/js/idb.js',
  '/src/js/utility.js',
  '/src/js/material.min.js',

  // CSS
  '/src/css/app.css',
  '/src/css/feed.css',

  // Imágenes locales
  '/src/images/main-image-lg.jpg',
  '/src/images/main-image-sm.jpg',
  '/src/images/main-image.jpg'
];

// ========================================
// INSTALACIÓN
// ========================================

self.addEventListener('install', function(event) {
  console.log('[SW] Instalando UTEQGram');

  event.waitUntil(
    caches.open(CACHE_STATIC_NAME)
      .then(function(cache) {
        console.log('[SW] Guardando archivos estáticos');

        return cache.addAll(STATIC_FILES);
      })
      .then(function() {
        return self.skipWaiting();
      })
  );
});

// ========================================
// ACTIVACIÓN
// ========================================

self.addEventListener('activate', function(event) {
  console.log('[SW] Activando UTEQGram');

  event.waitUntil(
    caches.keys()
      .then(function(keys) {
        return Promise.all(
          keys.map(function(key) {
            if (
              key !== CACHE_STATIC_NAME &&
              key !== CACHE_DYNAMIC_NAME &&
              (
                key.indexOf('static-v') === 0 ||
                key.indexOf('dynamic-v') === 0
              )
            ) {
              console.log('[SW] Eliminando caché:', key);

              return caches.delete(key);
            }
          })
        );
      })
      .then(function() {
        return self.clients.claim();
      })
  );
});

// ========================================
// PETICIONES DE RED
// ========================================

self.addEventListener('fetch', function(event) {
  var request = event.request;

  // No interceptar escrituras.
  // El nuevo feed.js se encarga de enviar
  // las publicaciones pendientes a Firebase.
  if (request.method !== 'GET') {
    return;
  }

  var requestUrl = new URL(request.url);

  // ========================================
  // FIREBASE: CONSULTAR DIRECTAMENTE
  // ========================================

  if (
    requestUrl.hostname.endsWith(
      '.firebaseio.com'
    ) ||
    requestUrl.hostname.endsWith(
      '.firebasedatabase.app'
    )
  ) {
    return;
  }

  // ========================================
  // NAVEGACIÓN: NETWORK FIRST
  // ========================================

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function(response) {
          return response;
        })
        .catch(function() {
          return caches.match('/index.html')
            .then(function(cached) {
              return cached ||
                caches.match('/offline.html');
            });
        })
    );

    return;
  }

  // ========================================
  // ARCHIVOS ESTÁTICOS: CACHE FIRST
  // ========================================

  if (
    requestUrl.origin === self.location.origin &&
    STATIC_FILES.indexOf(requestUrl.pathname) !== -1
  ) {
    event.respondWith(
      caches.match(request)
        .then(function(cached) {
          return cached || fetch(request);
        })
    );

    return;
  }

  // ========================================
  // RECURSOS DINÁMICOS
  // ========================================

  event.respondWith(
    caches.match(request)
      .then(function(cached) {
        if (cached) {
          return cached;
        }

        return fetch(request)
          .then(function(response) {
            if (
              !response ||
              !response.ok
            ) {
              return response;
            }

            var copy = response.clone();

            event.waitUntil(
              caches.open(CACHE_DYNAMIC_NAME)
                .then(function(cache) {
                  return cache.put(request, copy);
                })
                .catch(function(error) {
                  console.warn(
                    '[SW] No se pudo guardar recurso:',
                    error
                  );
                })
            );

            return response;
          })
          .catch(function(error) {
            console.warn(
              '[SW] Recurso no disponible:',
              error
            );

            return Response.error();
          });
      })
  );
});

// ========================================
// FIN DEL SERVICE WORKER
// ========================================

// La sincronización de publicaciones se
// administra desde feed.js mediante IndexedDB
// y los eventos online, pageshow y
// visibilitychange.
//
// No se utiliza aquí el evento sync antiguo.
