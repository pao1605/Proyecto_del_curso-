
'use strict';

// ========================================
// UTEQGRAM - SERVICE WORKER
// CÁMARA, GALERÍA Y FUNCIONAMIENTO OFFLINE
// ========================================

importScripts('/src/js/idb.js');
importScripts('/src/js/utility.js');

// ========================================
// CONFIGURACIÓN DE CACHÉ
// ========================================

var CACHE_STATIC_NAME = 'static-v18';
var CACHE_DYNAMIC_NAME = 'dynamic-v14';

// ========================================
// ARCHIVOS ESTÁTICOS
// ========================================

var STATIC_FILES = [
  '/',
  '/index.html',
  '/offline.html',

  // INSTALACIÓN PWA
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',

  // JAVASCRIPT
  '/src/js/app.js',
  '/src/js/feed.js',
  '/src/js/camera.js',
  '/src/js/firebase-config.js',
  '/src/js/idb.js',
  '/src/js/utility.js',
  '/src/js/material.min.js',

  // CSS
  '/src/css/app.css',
  '/src/css/feed.css',

  // IMÁGENES LOCALES
  '/src/images/main-image-lg.jpg',
  '/src/images/main-image-sm.jpg',
  '/src/images/main-image.jpg'
];

// ========================================
// INSTALACIÓN DEL SERVICE WORKER
// ========================================

self.addEventListener('install', function(event) {

  console.log('[SW] Instalando UTEQGram');

  event.waitUntil(
    caches.open(CACHE_STATIC_NAME)
      .then(function(cache) {

        console.log(
          '[SW] Guardando archivos estáticos'
        );

        return cache.addAll(STATIC_FILES);
      })
      .then(function() {

        console.log(
          '[SW] Archivos estáticos guardados'
        );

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

            // Conservar únicamente las versiones
            // actuales de caché de UTEQGram.
            if (
              key !== CACHE_STATIC_NAME &&
              key !== CACHE_DYNAMIC_NAME &&
              (
                key.indexOf('static-v') === 0 ||
                key.indexOf('dynamic-v') === 0
              )
            ) {

              console.log(
                '[SW] Eliminando caché anterior:',
                key
              );

              return caches.delete(key);
            }

            return Promise.resolve();
          })
        );
      })
      .then(function() {

        console.log(
          '[SW] Service Worker activado'
        );

        return self.clients.claim();
      })
  );
});

// ========================================
// IDENTIFICAR ARCHIVOS ESTÁTICOS
// ========================================

function esArchivoEstatico(url) {

  if (url.origin !== self.location.origin) {
    return false;
  }

  return STATIC_FILES.indexOf(url.pathname) !== -1;
}

// ========================================
// IDENTIFICAR SERVICIOS FIREBASE
// ========================================

function esServicioFirebase(url) {

  var hostname = url.hostname;

  return (
    hostname.endsWith('.firebaseio.com') ||
    hostname.endsWith('.firebasedatabase.app') ||
    hostname === 'identitytoolkit.googleapis.com' ||
    hostname === 'securetoken.googleapis.com'
  );
}

// ========================================
// PETICIONES DE RED
// ========================================

self.addEventListener('fetch', function(event) {

  var request = event.request;

  // ========================================
  // 1. NO INTERCEPTAR ESCRITURAS
  // ========================================

  // Las publicaciones POST y PUT deben
  // llegar directamente a Firebase.
  // También se dejan pasar DELETE y PATCH.
  if (request.method !== 'GET') {
    return;
  }

  var requestUrl = new URL(request.url);

  // ========================================
  // 2. FIREBASE REALTIME DATABASE Y AUTH
  // ========================================

  // Las lecturas de datos y las solicitudes
  // de autenticación van directamente
  // a sus servicios correspondientes.
  //
  // feed.js utiliza IndexedDB cuando
  // no puede consultar Realtime Database.

  if (esServicioFirebase(requestUrl)) {
    return;
  }

  // ========================================
  // 3. NAVEGACIÓN - NETWORK FIRST
  // ========================================

  if (request.mode === 'navigate') {

    event.respondWith(
      fetch(request)
        .then(function(response) {

          return response;
        })
        .catch(function(error) {

          console.warn(
            '[SW] Navegación sin internet:',
            error
          );

          // Recuperar aplicación desde caché.
          return caches.match('/index.html')
            .then(function(cached) {

              if (cached) {
                return cached;
              }

              return caches.match('/offline.html');
            });
        })
    );

    return;
  }

  // ========================================
  // 4. ARCHIVOS ESTÁTICOS - CACHE FIRST
  // ========================================

  if (esArchivoEstatico(requestUrl)) {

    event.respondWith(
      caches.open(CACHE_STATIC_NAME)
        .then(function(cache) {

          // Permite recuperar archivos aunque
          // tengan parámetros como:
          // feed.js?v=5
          // camera.js?v=5

          return cache.match(
            request,
            { ignoreSearch: true }
          );
        })
        .then(function(cached) {

          if (cached) {

            console.log(
              '[SW] Archivo desde caché:',
              requestUrl.pathname
            );

            return cached;
          }

          return fetch(request);
        })
    );

    return;
  }

  // ========================================
  // 5. RECURSOS DINÁMICOS
  // ========================================

  // Aquí se incluyen imágenes remotas,
  // fuentes y librerías externas.
  //
  // Las respuestas válidas pueden
  // almacenarse para consultarlas offline.

  event.respondWith(
    caches.match(request)
      .then(function(cached) {

        if (cached) {
          return cached;
        }

        return fetch(request)
          .then(function(response) {

            // No guardar respuestas incorrectas.
            if (
              !response ||
              !response.ok
            ) {

              return response;
            }

            // No almacenar respuestas opacas
            // ni resultados que no sean seguros
            // de guardar en Cache Storage.
            if (response.type === 'opaque') {
              return response;
            }

            var copy = response.clone();

            event.waitUntil(
              caches.open(CACHE_DYNAMIC_NAME)
                .then(function(cache) {

                  return cache.put(
                    request,
                    copy
                  );
                })
                .catch(function(error) {

                  console.warn(
                    '[SW] Error guardando recurso:',
                    error
                  );
                })
            );

            return response;
          })
          .catch(function(error) {

            console.warn(
              '[SW] Recurso no disponible:',
              request.url,
              error
            );

            return Response.error();
          });
      })
  );
});

// ========================================
// SINCRONIZACIÓN DE PUBLICACIONES
// ========================================

// La sincronización de publicaciones
// continúa en feed.js.
//
// feed.js utiliza:
//
// - IndexedDB: sync-posts
// - IndexedDB: posts
// - Firebase Storage
// - Firebase Realtime Database
//
// El formulario guarda las fotografías
// y los datos localmente.
//
// Cuando regresa la conexión,
// feed.js intenta sincronizarlos.
//
// Se utilizan los eventos:
//
// - online
// - pageshow
// - visibilitychange
// - Reintentos periódicos
//
// IMPORTANTE:
// El evento sync anterior permanece
// deshabilitado para evitar que publique
// registros sin subir antes la fotografía.
//
// ========================================
// FIN DEL SERVICE WORKER
// ========================================

console.log(
  '[SW] UTEQGram preparado para cámara y offline'
);
