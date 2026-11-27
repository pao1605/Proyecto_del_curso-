
'use strict';

// ========================================
// UTEQGRAM - NOTIFICACIONES PUSH
// ========================================

// Pega únicamente tu clave VAPID pública.
var VAPID_KEY = 'BNOtkBJQHI8m4NKEYcsQ2DH4pzLOjYDKqBscai87fm528SARUo0PyWkZNZxXIQEsH754XHP9mkgYhNIGtTU-0wo';

var messagingUTEQGram = null;
var solicitandoNotificaciones = false;

// ========================================
// MOSTRAR AVISO
// ========================================

function avisoNotificaciones(mensaje) {
  console.log('[Notificaciones]', mensaje);

  if (typeof mostrarMensaje === 'function') {
    mostrarMensaje(mensaje);
  } else {
    alert(mensaje);
  }
}

// ========================================
// HABILITAR NOTIFICACIONES
// ========================================

async function habilitarNotificaciones() {

  if (solicitandoNotificaciones) return;

  solicitandoNotificaciones = true;

  try {

    if (
      !('serviceWorker' in navigator) ||
      !('Notification' in window) ||
      !('PushManager' in window)
    ) {
      avisoNotificaciones(
        'Este navegador no admite notificaciones push.'
      );
      return;
    }

    if (
      typeof firebase === 'undefined' ||
      !firebase.messaging
    ) {
      throw new Error(
        'Firebase Messaging no está cargado.'
      );
    }

    var compatible = await firebase.messaging.isSupported();

    if (!compatible) {
      avisoNotificaciones(
        'Firebase Messaging no es compatible con este navegador.'
      );
      return;
    }

    if (
      !VAPID_KEY ||
      VAPID_KEY === 'PEGA_AQUI_TU_CLAVE_VAPID_PUBLICA'
    ) {
      throw new Error(
        'Falta configurar la clave VAPID pública.'
      );
    }

    // Solicitamos permiso únicamente
    // cuando el usuario presiona el botón.
    var permiso = Notification.permission;

    if (permiso === 'default') {
      permiso = await Notification.requestPermission();
    }

    if (permiso !== 'granted') {
      avisoNotificaciones(
        'No se concedió permiso para las notificaciones.'
      );
      return;
    }

    // Reutilizamos el Service Worker de la PWA.
    var registro =
      await navigator.serviceWorker.ready;

    messagingUTEQGram = firebase.messaging();

    // Obtener token para este navegador.
    var token = await messagingUTEQGram.getToken({
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registro
    });

    if (!token) {
      throw new Error(
        'Firebase no pudo generar el token FCM.'
      );
    }

    console.log(
      'Token FCM generado correctamente.'
    );
    


    console.log(
      'Longitud del token:',
      token.length
    );

    // Evitamos imprimir el token completo.
    avisoNotificaciones(
      'Notificaciones habilitadas correctamente.'
    );

  } catch (error) {

    console.error(
      'Error configurando notificaciones:',
      error
    );

    avisoNotificaciones(
      'No se pudieron activar las notificaciones.'
    );

  } finally {

    solicitandoNotificaciones = false;
  }
}

// ========================================
// RECIBIR MENSAJES EN PRIMER PLANO
// ========================================

async function prepararMensajesEnPrimerPlano() {

  try {

    if (
      typeof firebase === 'undefined' ||
      !firebase.messaging
    ) {
      return;
    }

    if (!(await firebase.messaging.isSupported())) {
      return;
    }

    var messaging = firebase.messaging();

    messaging.onMessage(function(payload) {

      console.log(
        'Notificación recibida en primer plano:',
        payload
      );

      var titulo =
        payload.notification &&
        payload.notification.title
          ? payload.notification.title
          : 'UTEQGram';

      avisoNotificaciones(
        'Nueva notificación: ' + titulo
      );
    });

  } catch (error) {

    console.warn(
      'No se pudo configurar onMessage:',
      error
    );
  }
}

// ========================================
// ACTIVAR AMBOS BOTONES
// ========================================

function iniciarNotificaciones() {

  var botones =
    document.querySelectorAll(
      '.enable-notifications'
    );

  botones.forEach(function(boton) {

    boton.addEventListener(
      'click',
      habilitarNotificaciones
    );
  });

  console.log(
    'Botones de notificaciones encontrados:',
    botones.length
  );

  prepararMensajesEnPrimerPlano();
}

if (document.readyState === 'loading') {

  document.addEventListener(
    'DOMContentLoaded',
    iniciarNotificaciones
  );

} else {

  iniciarNotificaciones();
}
