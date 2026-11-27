
'use strict';

// ========================================
// UTEQGRAM - SERVICE WORKER
// PWA + OFFLINE + FIREBASE MESSAGING
// ========================================

// ========================================
// CONFIGURACIÓN DE CACHÉ
// ========================================

var CACHE_STATIC_NAME = 'static-v19';
var CACHE_DYNAMIC_NAME = 'dynamic-v15';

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
  '/src/js/camera.js',
  '/src/js/notifications.js',
  '/src/js/firebase-config.js',
  '/src/js/idb.js',
  '/src/js/utility.js',
  '/src/js/material.min.js',

  // CSS
  '/src/css/app.css',
  '/src/css/feed.css',

  // Imágenes
  '/src/images/main-image-lg.jpg',
  '/src/images/main-image-sm.jpg',
  '/src/images/main-image.jpg'
];

// ========================================
// AL ABRIR UNA NOTIFICACIÓN
// ========================================

// Este evento se registra antes de importar
// Firebase Messaging, como indica Firebase.

self.addEventListener(
  'notificationclick',
  function(event) {

    event.notification.close();

    var destino = new URL(
      '/',
      self.registration.scope
    ).href;

    event.waitUntil(
      self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      })
      .then(function(clientes) {

        // Reutilizar una ventana existente
        // del mismo sitio.
        for (var i = 0; i < clientes.length; i++) {

          var cliente = clientes[i];

          if (
            new URL(cliente.url).origin ===
            new URL(destino).origin
          ) {

            return cliente.navigate(destino)
              .then(function() {
                return cliente.focus();
              });
          }
        }

        // Abrir UTEQGram si no hay ventana.
        if (self.clients.openWindow) {
          return self.clients.openWindow(destino);
        }
      })
    );
  }
);

// ========================================
// FIREBASE MESSAGING EN SEGUNDO PLANO
// ========================================

// Firebase se inicializa aquí de manera
// independiente al JavaScript de la página.
//
// No importamos firebase-config.js porque
// ese archivo también utiliza Authentication
// y Storage del contexto de navegador.

importScripts(
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js'
);

importScripts(
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js'
);

// Configuración de la misma aplicación Firebase.
var firebaseConfigSW = {
  apiKey: 'AIzaSyDN65FMbR4MOSUhUur1-P0gZHuuDsieqRM',
  authDomain: 'uteqgram-1d226.firebaseapp.com',
  projectId: 'uteqgram-1d226',
  storageBucket: 'uteqgram-1d226.firebasestorage.app',
  messagingSenderId: '603083743502',
  appId: '1:603083743502:web:0e031a2b03d9308739775f'
};

firebase.initializeApp(firebaseConfigSW);

var messagingSW = firebase.messaging();

// ========================================
// RECIBIR NOTIFICACIONES EN SEGUNDO PLANO
// ========================================

messagingSW.onBackgroundMessage(
  function(payload) {

    console.log(
      '[SW] Mensaje FCM recibido:',
      payload.messageId || 'sin identificador'
    );

    // Si Firebase recibe un mensaje con
    // notification, el SDK ya se encarga
    // de mostrar la notificación.
    //
    // No volver a mostrarla aquí para
    // evitar duplicados en Android.

    if (payload.notification) {
      return;
    }

    // Para mensajes que únicamente
    // contienen datos, mostramos una
    // notificación manualmente.

    var datos = payload.data || {};

    var titulo =
      datos.title || 'UTEQGram';

    var cuerpo =
      datos.body ||
      'Tienes una nueva publicación.';

    return self.registration.showNotification(
      titulo,
      {
        body: cuerpo,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: datos.tag || 'uteqgram-aviso',
        data: {
          url: '/'
        }
      }
    );
  }
);

// ========================================
// INDEXEDDB Y UTILIDADES ORIGINALES
// ========================================

importScripts('/src/js/idb.js');
importScripts('/src/js/utility.js');

// ========================================
// INSTALACIÓN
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
          '[SW] Archivos guardados correctamente'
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

            if (
              key !== CACHE_STATIC_NAME &&
              key !== CACHE_DYNAMIC_NAME &&
              (
                key.indexOf('static-v') === 0 ||
                key.indexOf('dynamic-v') === 0
              )
            ) {

              console.log(
                '[SW] Eliminando caché:',
                key
              );

              return caches.delete(key);
            }

            return Promise.resolve();
          })
        );
      })
      .then(function() {

        return self.clients.claim();
      })
  );
});

// ========================================
// IDENTIFICAR RECURSOS FIREBASE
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
  // NO INTERCEPTAR ESCRITURAS
  // ========================================

  // Firebase Storage y Realtime Database
  // necesitan realizar peticiones POST/PUT.

  if (request.method !== 'GET') {
    return;
  }

  var requestUrl = new URL(request.url);

  // ========================================
  // FIREBASE: ACCESO DIRECTO
  // ========================================

  // Los datos de publicaciones offline
  // se administran desde feed.js e IndexedDB.

  if (esServicioFirebase(requestUrl)) {
    return;
  }

  // ========================================
  // NAVEGACIÓN - NETWORK FIRST
  // ========================================

  if (request.mode === 'navigate') {

    event.respondWith(
      fetch(request)
        .then(function(response) {

          return response;
        })
        .catch(function(error) {

          console.warn(
            '[SW] Navegación offline:',
            error
          );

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
  // RECURSOS ESTÁTICOS - CACHE FIRST
  // ========================================

  if (
    requestUrl.origin === self.location.origin &&
    STATIC_FILES.indexOf(requestUrl.pathname) !== -1
  ) {

    event.respondWith(
      caches.open(CACHE_STATIC_NAME)
        .then(function(cache) {

          return cache.match(
            request,
            { ignoreSearch: true }
          );
        })
        .then(function(cached) {

          if (cached) {
            return cached;
          }

          return fetch(request);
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

            if (!response || !response.ok) {
              return response;
            }

            if (response.type === 'opaque') {
              return response;
            }

            var copia = response.clone();

            event.waitUntil(
              caches.open(CACHE_DYNAMIC_NAME)
                .then(function(cache) {

                  return cache.put(
                    request,
                    copia
                  );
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
// SINCRONIZACIÓN OFFLINE
// ========================================

// La sincronización de publicaciones
// continúa siendo responsabilidad
// de feed.js.
//
// IndexedDB:
// - posts
// - sync-posts
//
// Firebase:
// - Realtime Database
// - Storage
//
// No agregamos el evento sync antiguo
// para evitar que se publiquen datos
// sin subir primero las fotografías.
//
// ========================================
// FIN
// ========================================

console.log(
  '[SW] UTEQGram con Firebase Messaging cargado'
);
