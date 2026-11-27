
'use strict';

// ========================================
// REFERENCIAS HTML
// ========================================

var shareImageButton = document.querySelector('#share-image-button');
var createPostArea = document.querySelector('#create-post');
var closeCreatePostModalButton = document.querySelector('#close-create-post-modal-btn');
var sharedMomentsArea = document.querySelector('#shared-moments');
var form = document.querySelector('#create-post form');
var titleInput = document.querySelector('#title');
var locationInput = document.querySelector('#location');
var postButton = document.querySelector('#post-btn');

// ========================================
// CONFIGURACIÓN FIREBASE
// ========================================

var FIREBASE_URL =
  'https://uteqgram-1d226-default-rtdb.firebaseio.com/post.json';

var FIREBASE_BASE =
  'https://uteqgram-1d226-default-rtdb.firebaseio.com/post/';

var IMAGE_URL =
  'https://firebasestorage.googleapis.com/v0/b/uteqgram-1d226.firebasestorage.app/o/bella.jpeg?alt=media&token=a9293a17-0509-4bd0-a3d4-58f7bba5ca2f';

// ========================================
// VARIABLES GENERALES
// ========================================

var publicacionesRemotas = [];
var sincronizando = false;
var publicando = false;
var cargando = false;
var inicioCompletado = false;

// ========================================
// ABRIR Y CERRAR FORMULARIO
// ========================================

function openCreatePostModal() {
  if (createPostArea) {
    createPostArea.style.transform = 'translateY(0)';
  }
}

function closeCreatePostModal() {
  if (createPostArea) {
    createPostArea.style.transform = 'translateY(100vh)';
  }
}

if (shareImageButton) {
  shareImageButton.addEventListener(
    'click',
    openCreatePostModal
  );
}

if (closeCreatePostModalButton) {
  closeCreatePostModalButton.addEventListener(
    'click',
    closeCreatePostModal
  );
}

// ========================================
// MOSTRAR MENSAJES SIN ERRORES
// ========================================

function mostrarMensaje(mensaje) {
  var snackbar = document.querySelector('#confirmation-toast');

  // Utilizar MaterialSnackbar solo cuando esté disponible.
  if (
    snackbar &&
    snackbar.MaterialSnackbar &&
    typeof snackbar.MaterialSnackbar.showSnackbar === 'function'
  ) {
    snackbar.MaterialSnackbar.showSnackbar({
      message: mensaje,
      timeout: 3500
    });

    return;
  }

  // Alternativa compatible con iPhone y Android.
  console.log('UTEQGram: ' + mensaje);

  var aviso = document.getElementById('uteqgram-aviso');

  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'uteqgram-aviso';

    aviso.style.position = 'fixed';
    aviso.style.bottom = '24px';
    aviso.style.left = '50%';
    aviso.style.transform = 'translateX(-50%)';
    aviso.style.background = '#323232';
    aviso.style.color = '#ffffff';
    aviso.style.padding = '12px 18px';
    aviso.style.borderRadius = '8px';
    aviso.style.zIndex = '99999';
    aviso.style.maxWidth = '85%';
    aviso.style.textAlign = 'center';
    aviso.style.fontSize = '14px';

    document.body.appendChild(aviso);
  }

  aviso.textContent = mensaje;
  aviso.style.display = 'block';

  clearTimeout(mostrarMensaje.temporizador);

  mostrarMensaje.temporizador = setTimeout(function() {
    aviso.style.display = 'none';
  }, 3500);
}

// ========================================
// ELIMINAR TARJETAS DE PANTALLA
// ========================================

function clearCards() {
  if (!sharedMomentsArea) return;

  while (sharedMomentsArea.firstChild) {
    sharedMomentsArea.removeChild(
      sharedMomentsArea.firstChild
    );
  }
}

// ========================================
// CREAR TARJETA
// ========================================

function createCard(data, pendiente) {
  if (!data || !sharedMomentsArea) return;

  var cardWrapper = document.createElement('div');

  cardWrapper.className =
    'shared-moment-card mdl-card mdl-shadow--2dp';

  // IMAGEN
  var cardTitle = document.createElement('div');

  cardTitle.className = 'mdl-card__title';

  if (data.image) {
    cardTitle.style.backgroundImage =
      'url("' + data.image + '")';
  }

  cardTitle.style.backgroundSize = 'cover';
  cardTitle.style.backgroundPosition = 'center';
  cardTitle.style.height = '180px';

  // TÍTULO
  var cardTitleText = document.createElement('h2');

  cardTitleText.className = 'mdl-card__title-text';
  cardTitleText.style.color = 'white';
  cardTitleText.textContent = data.title || '';

  cardTitle.appendChild(cardTitleText);
  cardWrapper.appendChild(cardTitle);

  // UBICACIÓN
  var cardSupportingText = document.createElement('div');

  cardSupportingText.className = 'mdl-card__supporting-text';
  cardSupportingText.textContent = data.location || '';
  cardSupportingText.style.textAlign = 'center';

  cardWrapper.appendChild(cardSupportingText);

  // INDICADOR OFFLINE
  if (pendiente) {
    var estado = document.createElement('div');

    estado.textContent = 'Pendiente de sincronización';

    estado.style.color = '#e65100';
    estado.style.fontSize = '13px';
    estado.style.fontWeight = 'bold';
    estado.style.textAlign = 'center';
    estado.style.padding = '10px';

    cardWrapper.appendChild(estado);
  }

  sharedMomentsArea.appendChild(cardWrapper);

  // Actualizar componentes Material Design Lite.
  if (typeof componentHandler !== 'undefined') {
    try {
      componentHandler.upgradeElement(cardWrapper);
    } catch (error) {
      console.warn('Error de Material Design:', error);
    }
  }
}

// ========================================
// OBTENER PUBLICACIONES PENDIENTES
// ========================================

async function obtenerPendientes() {
  try {
    return await readAllData('sync-posts');
  } catch (error) {
    console.error('Error leyendo pendientes:', error);
    throw error;
  }
}

// ========================================
// ACTUALIZAR EL FEED
// ========================================

async function actualizarFeed() {
  var pendientes;

  try {
    pendientes = await obtenerPendientes();
  } catch (error) {
    // No borrar el feed si IndexedDB falla.
    return;
  }

  var publicaciones = [];
  var ids = new Set();

  // PRIMERO LAS PUBLICACIONES PENDIENTES
  pendientes.forEach(function(post) {
    if (!post) return;

    publicaciones.push({
      data: post,
      pendiente: true
    });

    if (post.id) {
      ids.add(String(post.id));
    }
  });

  // DESPUÉS LAS PUBLICACIONES DE FIREBASE
  publicacionesRemotas.forEach(function(post) {
    if (!post) return;

    if (post.id && ids.has(String(post.id))) {
      return;
    }

    publicaciones.push({
      data: post,
      pendiente: false
    });

    if (post.id) {
      ids.add(String(post.id));
    }
  });

  clearCards();

  publicaciones.forEach(function(item) {
    createCard(item.data, item.pendiente);
  });

  console.log(
    'Feed actualizado:',
    publicaciones.length,
    'publicaciones'
  );
}

// ========================================
// CARGAR PUBLICACIONES DE FIREBASE
// ========================================

async function cargarPublicaciones() {
  if (cargando) return;

  cargando = true;

  try {
    var response = await fetch(FIREBASE_URL, {
      method: 'GET',
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error('Firebase HTTP ' + response.status);
    }

    var datos = await response.json();

    var nuevasPublicaciones = [];

    // Conservar las publicaciones anteriores.
    if (datos && typeof datos === 'object') {
      Object.keys(datos).forEach(function(key) {
        var post = datos[key];

        if (!post || typeof post !== 'object') {
          return;
        }

        // Algunas publicaciones antiguas no tienen ID.
        // Se usa la clave de Firebase para el caché local.
        nuevasPublicaciones.push(
          Object.assign({}, post, {
            id: post.id || key
          })
        );
      });
    }

    publicacionesRemotas = nuevasPublicaciones;

    // Guardar copia local para consultar sin internet.
    await clearAllData('posts');

    for (var post of publicacionesRemotas) {
      await writeData('posts', post);
    }

    console.log(
      'Publicaciones obtenidas de Firebase:',
      publicacionesRemotas.length
    );

  } catch (error) {
    console.warn(
      'Firebase no disponible, usando datos locales:',
      error
    );

    // Recuperar datos locales cuando no hay red.
    // No borrar las publicaciones que ya están visibles.
    if (publicacionesRemotas.length === 0) {
      try {
        publicacionesRemotas = await readAllData('posts');
      } catch (errorLocal) {
        console.error(
          'Error leyendo publicaciones locales:',
          errorLocal
        );
      }
    }

  } finally {
    cargando = false;
    await actualizarFeed();
  }
}

// ========================================
// CREAR IDENTIFICADOR ÚNICO
// ========================================

function generarId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID === 'function'
  ) {
    return 'post_' + window.crypto.randomUUID();
  }

  return 'post_' +
    Date.now().toString(36) + '_' +
    Math.random().toString(36).slice(2, 12);
}

// ========================================
// SINCRONIZAR PUBLICACIONES PENDIENTES
// ========================================

async function sincronizarPublicaciones() {
  // navigator.onLine es orientativo.
  // El fetch confirmará si Firebase responde.
  if (sincronizando || !navigator.onLine) {
    return;
  }

  sincronizando = true;

  try {
    var pendientes = await obtenerPendientes();
    var exitosos = 0;

    for (var post of pendientes) {
      try {
        // Clave estable para evitar duplicaciones.
        var clave = String(post.id).replace(
          /[.#$\[\]\/]/g,
          '_'
        );

        var destino = FIREBASE_BASE +
          encodeURIComponent(clave) + '.json';

        var response = await fetch(destino, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(post)
        });

        if (!response.ok) {
          throw new Error(
            'Error HTTP: ' + response.status
          );
        }

        // Asegurar primero la copia local.
        await writeData('posts', post);

        // Quitar de pendientes solamente cuando
        // Firebase haya confirmado la publicación.
        await deleteItemFromData('sync-posts', post.id);

        // Agregar a la lista en pantalla.
        var existe = publicacionesRemotas.some(
          function(item) {
            return item.id === post.id;
          }
        );

        if (!existe) {
          publicacionesRemotas.unshift(post);
        }

        exitosos++;

        console.log(
          'Publicación sincronizada:',
          post.title
        );

      } catch (error) {
        console.warn(
          'Publicación todavía pendiente:',
          post.title,
          error
        );
      }
    }

    await actualizarFeed();

    if (exitosos > 0) {
      mostrarMensaje(
        exitosos + ' publicación(es) sincronizada(s)'
      );

      // Consultar el estado actualizado de Firebase.
      await cargarPublicaciones();
    }

  } catch (error) {
    console.error(
      'Error general de sincronización:',
      error
    );

  } finally {
    sincronizando = false;
  }
}

// ========================================
// CREAR PUBLICACIÓN
// ========================================

if (form) {
  form.addEventListener('submit', async function(event) {
    event.preventDefault();

    if (publicando) return;

    var titulo = titleInput.value.trim();
    var ubicacion = locationInput.value.trim();

    if (!titulo || !ubicacion) {
      alert(
        'Por favor, ingresa un título y una ubicación.'
      );
      return;
    }

    publicando = true;

    if (postButton) {
      postButton.disabled = true;
    }

    var post = {
      id: generarId(),
      title: titulo,
      location: ubicacion,
      image: IMAGE_URL
    };

    try {
      // GUARDAR SIEMPRE PRIMERO EN INDEXEDDB
      await writeData('sync-posts', post);

      // MOSTRAR INMEDIATAMENTE EN EL FEED
      await actualizarFeed();

      // CERRAR FORMULARIO
      closeCreatePostModal();
      form.reset();

      if (navigator.onLine) {
        mostrarMensaje(
          'Publicación guardada. Sincronizando...'
        );

        await sincronizarPublicaciones();

      } else {
        mostrarMensaje(
          'Publicación guardada sin internet'
        );
      }

    } catch (error) {
      console.error('Error al publicar:', error);

      alert(
        'No se pudo completar la publicación. ' +
        'Revisa la consola.'
      );

    } finally {
      publicando = false;

      if (postButton) {
        postButton.disabled = false;
      }
    }
  });
}

// ========================================
// RECUPERAR CONEXIÓN
// ========================================

window.addEventListener('online', function() {
  console.log('Internet recuperado');

  sincronizarPublicaciones();
});

// ========================================
// VOLVER A ABRIR LA PWA
// ========================================

window.addEventListener('pageshow', function() {
  if (inicioCompletado) {
    sincronizarPublicaciones();
  }
});

// ========================================
// REGRESAR A PRIMER PLANO
// ========================================

document.addEventListener(
  'visibilitychange',
  function() {
    if (!document.hidden && inicioCompletado) {
      sincronizarPublicaciones();
    }
  }
);

// Reintentar mientras UTEQGram esté abierta.
setInterval(function() {
  if (!document.hidden && navigator.onLine) {
    sincronizarPublicaciones();
  }
}, 20000);

// ========================================
// INICIAR LA APLICACIÓN
// ========================================

async function iniciarFeed() {
  console.log('Iniciando UTEQGram...');

  // Primero mostrar publicaciones almacenadas.
  try {
    publicacionesRemotas = await readAllData('posts');

    await actualizarFeed();

  } catch (error) {
    console.error(
      'Error al recuperar publicaciones locales:',
      error
    );
  }

  // Después consultar Firebase.
  await cargarPublicaciones();

  inicioCompletado = true;

  // Intentar sincronizar publicaciones pendientes.
  await sincronizarPublicaciones();
}

iniciarFeed();
