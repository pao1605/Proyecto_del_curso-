
'use strict';

// ========================================
// UTEQGRAM - FEED DE PUBLICACIONES
// ========================================

// ========================================
// REFERENCIAS HTML
// ========================================

var shareImageButton =
  document.querySelector('#share-image-button');

var createPostArea =
  document.querySelector('#create-post');

var closeCreatePostModalButton =
  document.querySelector('#close-create-post-modal-btn');

var sharedMomentsArea =
  document.querySelector('#shared-moments');

var form =
  document.querySelector('#create-post form');

var titleInput =
  document.querySelector('#title');

var locationInput =
  document.querySelector('#location');

var postButton =
  document.querySelector('#post-btn');

// ========================================
// CONFIGURACIÓN FIREBASE
// ========================================

var FIREBASE_URL =
  'https://uteqgram-1d226-default-rtdb.firebaseio.com/post.json';

var FIREBASE_BASE =
  'https://uteqgram-1d226-default-rtdb.firebaseio.com/post/';

// Imagen original para publicaciones sin foto.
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

// Fotografías pendientes mostradas desde IndexedDB.
var urlsTemporales = [];

var TIPOS_IMAGEN = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

var LIMITE_IMAGEN = 5 * 1024 * 1024;

// ========================================
// ABRIR FORMULARIO
// ========================================

function openCreatePostModal() {

  if (createPostArea) {
    createPostArea.style.transform =
      'translateY(0)';
  }
}

// ========================================
// CERRAR FORMULARIO
// ========================================

function closeCreatePostModal() {

  if (createPostArea) {
    createPostArea.style.transform =
      'translateY(100vh)';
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
// MOSTRAR MENSAJES
// ========================================

function mostrarMensaje(mensaje) {

  var snackbar =
    document.querySelector('#confirmation-toast');

  if (
    snackbar &&
    snackbar.MaterialSnackbar &&
    typeof snackbar.MaterialSnackbar.showSnackbar ===
      'function'
  ) {

    snackbar.MaterialSnackbar.showSnackbar({
      message: mensaje,
      timeout: 3500
    });

    return;
  }

  // Alternativa compatible con móviles.
  console.log('UTEQGram: ' + mensaje);

  var aviso =
    document.getElementById('uteqgram-aviso');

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

  mostrarMensaje.temporizador = setTimeout(
    function() {
      aviso.style.display = 'none';
    },
    3500
  );
}

// ========================================
// LIMPIAR TARJETAS
// ========================================

function clearCards() {

  if (!sharedMomentsArea) return;

  // Liberar URLs de fotografías temporales.
  urlsTemporales.forEach(function(url) {
    URL.revokeObjectURL(url);
  });

  urlsTemporales = [];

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

  var cardWrapper =
    document.createElement('div');

  cardWrapper.className =
    'shared-moment-card mdl-card mdl-shadow--2dp';

  // ========================================
  // IMAGEN DE LA PUBLICACIÓN
  // ========================================

  var cardTitle =
    document.createElement('div');

  cardTitle.className = 'mdl-card__title';

  var imagenVisible = data.image;

  // Si la fotografía todavía no está
  // sincronizada, obtenerla desde IndexedDB.
  if (
    pendiente &&
    data.imageBlob instanceof Blob
  ) {

    imagenVisible =
      URL.createObjectURL(data.imageBlob);

    urlsTemporales.push(imagenVisible);
  }

  if (imagenVisible) {

    cardTitle.style.backgroundImage =
      'url("' + imagenVisible + '")';
  }

  cardTitle.style.backgroundSize = 'cover';
  cardTitle.style.backgroundPosition = 'center';
  cardTitle.style.height = '180px';

  // ========================================
  // TÍTULO
  // ========================================

  var cardTitleText =
    document.createElement('h2');

  cardTitleText.className =
    'mdl-card__title-text';

  cardTitleText.style.color = 'white';

  cardTitleText.textContent =
    data.title || '';

  cardTitle.appendChild(cardTitleText);

  cardWrapper.appendChild(cardTitle);

  // ========================================
  // UBICACIÓN
  // ========================================

  var cardSupportingText =
    document.createElement('div');

  cardSupportingText.className =
    'mdl-card__supporting-text';

  cardSupportingText.textContent =
    data.location || '';

  cardSupportingText.style.textAlign = 'center';

  cardWrapper.appendChild(cardSupportingText);

  // ========================================
  // ESTADO DE SINCRONIZACIÓN
  // ========================================

  if (pendiente) {

    var estado =
      document.createElement('div');

    estado.textContent =
      'Pendiente de sincronización';

    estado.style.color = '#e65100';
    estado.style.fontSize = '13px';
    estado.style.fontWeight = 'bold';
    estado.style.textAlign = 'center';
    estado.style.padding = '10px';

    cardWrapper.appendChild(estado);
  }

  sharedMomentsArea.appendChild(cardWrapper);

  // Actualizar Material Design Lite.
  if (typeof componentHandler !== 'undefined') {

    try {

      componentHandler.upgradeElement(
        cardWrapper
      );

    } catch (error) {

      console.warn(
        'Error de Material Design:',
        error
      );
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

    console.error(
      'Error leyendo pendientes:',
      error
    );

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

  // PRIMERO MOSTRAR PUBLICACIONES PENDIENTES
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

  // DESPUÉS MOSTRAR LAS PUBLICACIONES REMOTAS
  publicacionesRemotas.forEach(function(post) {

    if (!post) return;

    // Evitar mostrar publicaciones duplicadas.
    if (
      post.id &&
      ids.has(String(post.id))
    ) {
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

  // LIMPIAR Y VOLVER A DIBUJAR EL FEED
  clearCards();

  publicaciones.forEach(function(item) {

    createCard(
      item.data,
      item.pendiente
    );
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

    var response = await fetch(
      FIREBASE_URL,
      {
        method: 'GET',
        cache: 'no-store'
      }
    );

    if (!response.ok) {

      throw new Error(
        'Firebase HTTP ' + response.status
      );
    }

    var datos = await response.json();

    var nuevasPublicaciones = [];

    if (
      datos &&
      typeof datos === 'object'
    ) {

      Object.keys(datos).forEach(function(key) {

        var post = datos[key];

        if (
          !post ||
          typeof post !== 'object'
        ) {
          return;
        }

        nuevasPublicaciones.push(
          Object.assign({}, post, {
            id: post.id || key
          })
        );
      });
    }

    publicacionesRemotas = nuevasPublicaciones;

    // Guardar publicaciones remotas en IndexedDB.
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

    // Recuperar publicaciones offline.
    if (publicacionesRemotas.length === 0) {

      try {

        publicacionesRemotas =
          await readAllData('posts');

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
// GENERAR ID ÚNICO
// ========================================

function generarId() {

  if (
    window.crypto &&
    typeof window.crypto.randomUUID === 'function'
  ) {

    return 'post_' +
      window.crypto.randomUUID();
  }

  return 'post_' +
    Date.now().toString(36) + '_' +
    Math.random().toString(36).slice(2, 12);
}

// ========================================
// PREPARAR PUBLICACIÓN PARA FIREBASE
// ========================================

// Realtime Database almacena el enlace
// de la fotografía, no sus bytes.

function postParaFirebase(post, urlImagen) {

  return {

    id: post.id,

    title: post.title,

    location: post.location,

    image:
      urlImagen ||
      post.image ||
      IMAGE_URL

  };
}

// ========================================
// SUBIR FOTOGRAFÍA PENDIENTE
// ========================================

async function subirImagenPendiente(post) {

  // Si no se seleccionó fotografía,
  // conservar la imagen predeterminada.
  if (!(post.imageBlob instanceof Blob)) {

    return post.image || IMAGE_URL;
  }

  // Comprobar que Firebase esté preparado.
  if (
    typeof firebaseStorage === 'undefined' ||
    typeof usuarioFirebasePromise === 'undefined'
  ) {

    throw new Error(
      'Firebase Storage o Authentication no están preparados'
    );
  }

  // Esperar al usuario anónimo.
  var usuario = await usuarioFirebasePromise;

  if (!usuario || !usuario.uid) {

    throw new Error(
      'No hay sesión anónima de Firebase'
    );
  }

  var tipo =
    post.imageType ||
    post.imageBlob.type;

  var extensiones = {

    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'

  };

  // Validar formato y tamaño.
  if (
    !extensiones[tipo] ||
    post.imageBlob.size > LIMITE_IMAGEN
  ) {

    throw new Error(
      'Imagen inválida o mayor a 5 MB'
    );
  }

  // Nombre estable para evitar duplicados.
  var nombreSeguro =
    String(post.id).replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    );

  // Carpeta individual del usuario.
  var ruta =
    'publicaciones/' +
    usuario.uid + '/' +
    nombreSeguro +
    extensiones[tipo];

  var referencia =
    firebaseStorage.ref(ruta);

  // Comprobar si ya existe la fotografía.
  // Esto permite recuperar su URL
  // si un intento anterior se interrumpió.
  try {

    return await referencia.getDownloadURL();

  } catch (error) {

    if (error.code !== 'storage/object-not-found') {

      throw error;
    }
  }

  console.log(
    'Subiendo imagen pendiente:',
    ruta
  );

  // Subir la fotografía real.
  await referencia.put(
    post.imageBlob,
    {
      contentType: tipo
    }
  );

  // Obtener enlace de descarga.
  return await referencia.getDownloadURL();
}

// ========================================
// SINCRONIZAR PUBLICACIONES PENDIENTES
// ========================================

async function sincronizarPublicaciones() {

  // Evitar sincronizaciones simultáneas.
  if (
    sincronizando ||
    !navigator.onLine
  ) {
    return;
  }

  sincronizando = true;

  try {

    var pendientes =
      await obtenerPendientes();

    var exitosos = 0;

    for (var post of pendientes) {

      try {

        // Clave estable para evitar duplicados.
        var clave =
          String(post.id).replace(
            /[.#$\[\]\/]/g,
            '_'
          );

        var destino =
          FIREBASE_BASE +
          encodeURIComponent(clave) +
          '.json';

        // ========================================
        // SUBIR PRIMERO LA FOTOGRAFÍA
        // ========================================

        var urlImagen =
          await subirImagenPendiente(post);

        // Crear objeto sin datos binarios.
        var remoto =
          postParaFirebase(
            post,
            urlImagen
          );

        // ========================================
        // GUARDAR PUBLICACIÓN EN FIREBASE
        // ========================================

        var response = await fetch(
          destino,
          {
            method: 'PUT',

            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },

            body: JSON.stringify(remoto)
          }
        );

        if (!response.ok) {

          throw new Error(
            'Firebase HTTP ' +
            response.status
          );
        }

        // Guardar copia final local.
        await writeData(
          'posts',
          remoto
        );

        // Eliminar pendiente después de confirmar.
        await deleteItemFromData(
          'sync-posts',
          post.id
        );

        // ========================================
        // ACTUALIZAR PUBLICACIONES EN MEMORIA
        // ========================================

        var indice =
          publicacionesRemotas.findIndex(
            function(item) {
              return item.id === remoto.id;
            }
          );

        if (indice === -1) {

          publicacionesRemotas.unshift(
            remoto
          );

        } else {

          publicacionesRemotas[indice] =
            remoto;
        }

        exitosos++;

        console.log(
          'Publicación sincronizada:',
          remoto.title
        );

      } catch (error) {

        // No eliminar una publicación fallida.
        console.warn(
          'Publicación todavía pendiente:',
          post.title,
          error
        );
      }
    }

    // Refrescar tarjetas.
    await actualizarFeed();

    if (exitosos > 0) {

      mostrarMensaje(
        exitosos +
        ' publicación(es) sincronizada(s)'
      );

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
// CREAR NUEVA PUBLICACIÓN
// ========================================

if (form) {

  form.addEventListener(
    'submit',
    async function(event) {

      event.preventDefault();

      if (publicando) return;

      var titulo =
        titleInput.value.trim();

      var ubicacion =
        locationInput.value.trim();

      // ========================================
      // VALIDACIONES
      // ========================================

      if (!titulo || !ubicacion) {

        alert(
          'Por favor, ingresa un título y una ubicación.'
        );

        return;
      }

      if (titulo.length > 100) {

        alert(
          'El título no debe superar 100 caracteres.'
        );

        return;
      }

      if (ubicacion.length > 150) {

        alert(
          'La ubicación no debe superar 150 caracteres.'
        );

        return;
      }

      // Obtener fotografía desde camera.js.
      var archivo =
        typeof selectedImageFile !== 'undefined'
          ? selectedImageFile
          : null;

      // Comprobar formato y tamaño.
      if (
        archivo &&
        (
          TIPOS_IMAGEN.indexOf(archivo.type) === -1 ||
          archivo.size > LIMITE_IMAGEN
        )
      ) {

        alert(
          'Usa una foto JPG, PNG o WebP de hasta 5 MB.'
        );

        return;
      }

      publicando = true;

      if (postButton) {
        postButton.disabled = true;
      }

      // ========================================
      // PREPARAR PUBLICACIÓN
      // ========================================

      var post = {

        id: generarId(),

        title: titulo,

        location: ubicacion,

        image: IMAGE_URL
      };

      if (archivo) {

        // Guardar los bytes de la fotografía.
        // Las URLs blob: no sobreviven al reinicio.
        post.imageBlob = archivo;

        post.imageType = archivo.type;

        post.image = '';
      }

      try {

        // ========================================
        // GUARDAR PRIMERO EN INDEXEDDB
        // ========================================

        await writeData(
          'sync-posts',
          post
        );

        console.log(
          'Publicación guardada en IndexedDB:',
          post.title
        );

        // ========================================
        // MOSTRAR AL INSTANTE
        // ========================================

        await actualizarFeed();

        // ========================================
        // CERRAR Y LIMPIAR FORMULARIO
        // ========================================

        closeCreatePostModal();

        form.reset();

        if (
          typeof quitarFotografia === 'function'
        ) {

          quitarFotografia();
        }

        // ========================================
        // SINCRONIZAR SI HAY INTERNET
        // ========================================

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

        console.error(
          'Error al publicar:',
          error
        );

        alert(
          'No se pudo completar la publicación. Revisa la consola.'
        );

      } finally {

        publicando = false;

        if (postButton) {
          postButton.disabled = false;
        }
      }
    }
  );
}

// ========================================
// RECUPERAR CONEXIÓN
// ========================================

window.addEventListener(
  'online',
  function() {

    console.log('Internet recuperado');

    sincronizarPublicaciones();
  }
);

// ========================================
// VOLVER A ABRIR LA PWA
// ========================================

window.addEventListener(
  'pageshow',
  function() {

    if (inicioCompletado) {
      sincronizarPublicaciones();
    }
  }
);

// ========================================
// REGRESAR A PRIMER PLANO
// ========================================

document.addEventListener(
  'visibilitychange',
  function() {

    if (
      !document.hidden &&
      inicioCompletado
    ) {

      sincronizarPublicaciones();
    }
  }
);

// ========================================
// REINTENTAR CON LA PWA ABIERTA
// ========================================

setInterval(
  function() {

    if (
      !document.hidden &&
      navigator.onLine
    ) {

      sincronizarPublicaciones();
    }

  },
  20000
);

// ========================================
// INICIAR UTEQGRAM
// ========================================

async function iniciarFeed() {

  console.log('Iniciando UTEQGram...');

  // Mostrar primero datos locales.
  try {

    publicacionesRemotas =
      await readAllData('posts');

    await actualizarFeed();

  } catch (error) {

    console.error(
      'Error al recuperar publicaciones locales:',
      error
    );
  }

  // Obtener publicaciones actuales.
  await cargarPublicaciones();

  inicioCompletado = true;

  // Sincronizar pendientes.
  await sincronizarPublicaciones();
}

iniciarFeed();
