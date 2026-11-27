
'use strict';

// ========================================
// UTEQGRAM - CÁMARA Y GALERÍA
// ========================================

// REFERENCIAS HTML
var cameraInput = document.querySelector('#camera-input');
var galleryInput = document.querySelector('#gallery-input');

var cameraButton = document.querySelector('#open-camera-btn');
var galleryButton = document.querySelector('#open-gallery-btn');

var imagePreview = document.querySelector('#image-preview');
var previewContainer = document.querySelector('#image-preview-container');
var removeImageButton = document.querySelector('#remove-image-btn');

// VARIABLES GENERALES
var selectedImageFile = null;
var previewURL = null;

// Formatos permitidos en Firebase Storage
var formatosPermitidos = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

var TAMANO_MAXIMO = 5 * 1024 * 1024;

// ========================================
// ABRIR CÁMARA
// ========================================

if (cameraButton && cameraInput) {
  cameraButton.addEventListener('click', function() {
    cameraInput.click();
  });
}

// ========================================
// ABRIR GALERÍA
// ========================================

if (galleryButton && galleryInput) {
  galleryButton.addEventListener('click', function() {
    galleryInput.click();
  });
}

// ========================================
// MOSTRAR VISTA PREVIA
// ========================================

function mostrarVistaPrevia(file) {

  if (!file) {
    return;
  }

  // VALIDAR FORMATO
  if (!formatosPermitidos[file.type]) {
    alert('Selecciona una imagen JPG, PNG o WebP.');
    return;
  }

  // VALIDAR TAMAÑO
  if (file.size > TAMANO_MAXIMO) {
    alert('La imagen no debe superar los 5 MB.');
    return;
  }

  // GUARDAR IMAGEN SELECCIONADA
  selectedImageFile = file;

  // ELIMINAR URL TEMPORAL ANTERIOR
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
  }

  // CREAR URL TEMPORAL
  previewURL = URL.createObjectURL(file);

  // MOSTRAR FOTOGRAFÍA
  if (imagePreview && previewContainer) {
    imagePreview.src = previewURL;
    previewContainer.hidden = false;
  }

  console.log('Fotografía seleccionada:', file.name);
  console.log('Tipo:', file.type);
  console.log('Tamaño:', file.size, 'bytes');
}

// ========================================
// SELECCIONAR DESDE CÁMARA
// ========================================

if (cameraInput) {
  cameraInput.addEventListener('change', function(event) {
    mostrarVistaPrevia(event.target.files[0]);
  });
}

// ========================================
// SELECCIONAR DESDE GALERÍA
// ========================================

if (galleryInput) {
  galleryInput.addEventListener('change', function(event) {
    mostrarVistaPrevia(event.target.files[0]);
  });
}

// ========================================
// QUITAR FOTOGRAFÍA
// ========================================

function quitarFotografia() {

  selectedImageFile = null;

  if (cameraInput) {
    cameraInput.value = '';
  }

  if (galleryInput) {
    galleryInput.value = '';
  }

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }

  if (imagePreview) {
    imagePreview.removeAttribute('src');
  }

  if (previewContainer) {
    previewContainer.hidden = true;
  }

  console.log('Fotografía eliminada de la selección');
}

if (removeImageButton) {
  removeImageButton.addEventListener(
    'click',
    quitarFotografia
  );
}

// ========================================
// SUBIR FOTOGRAFÍA A FIREBASE STORAGE
// ========================================

async function probarSubidaFotografia() {

  console.log('Iniciando prueba de subida...');

  // COMPROBAR IMAGEN
  if (!selectedImageFile) {
    alert('Primero selecciona una fotografía.');
    return null;
  }

  if (!formatosPermitidos[selectedImageFile.type]) {
    alert('Formato de imagen no permitido.');
    return null;
  }

  if (selectedImageFile.size > TAMANO_MAXIMO) {
    alert('La fotografía supera los 5 MB.');
    return null;
  }

  try {

    // VERIFICAR SERVICIOS FIREBASE
    if (
      typeof firebaseStorage === 'undefined' ||
      typeof usuarioFirebasePromise === 'undefined'
    ) {
      throw new Error(
        'Firebase Storage o Authentication no están configurados.'
      );
    }

    // ESPERAR AUTENTICACIÓN ANÓNIMA
    var usuario = await usuarioFirebasePromise;

    if (!usuario || !usuario.uid) {
      throw new Error('No se pudo autenticar el usuario.');
    }

    console.log('Usuario autenticado:', usuario.uid);

    // CREAR NOMBRE ÚNICO
    var extension = formatosPermitidos[selectedImageFile.type];

    var nombreArchivo =
      'foto_' +
      Date.now() + '_' +
      Math.random().toString(36).slice(2, 12) +
      extension;

    // CARPETA DEL USUARIO
    var ruta =
      'publicaciones/' +
      usuario.uid + '/' +
      nombreArchivo;

    console.log('Ruta de Storage:', ruta);

    // REFERENCIA FIREBASE STORAGE
    var referencia = firebaseStorage.ref(ruta);

    // GUARDAR ARCHIVO SELECCIONADO
    // PARA EVITAR QUE CAMBIE DURANTE LA SUBIDA
    var archivo = selectedImageFile;

    console.log('Subiendo fotografía...');

    // ENVIAR A FIREBASE
    var resultado = await referencia.put(archivo, {
      contentType: archivo.type
    });

    console.log(
      'Archivo almacenado:',
      resultado.ref.fullPath
    );

    // OBTENER URL DE DESCARGA
    var urlImagen = await resultado.ref.getDownloadURL();

    console.log('Fotografía subida correctamente');
    console.log('URL de la fotografía:', urlImagen);

    // MOSTRAR CONFIRMACIÓN
    if (typeof mostrarMensaje === 'function') {
      mostrarMensaje(
        'Fotografía subida correctamente a Firebase Storage'
      );
    }

    // DEVOLVER URL PARA UTILIZARLA EN FEED.JS
    return urlImagen;

  } catch (error) {

    console.error(
      'Error al subir fotografía:',
      error.code || '',
      error.message || error
    );

    if (typeof mostrarMensaje === 'function') {
      mostrarMensaje('No se pudo subir la fotografía.');
    }

    return null;
  }
}

// ========================================
// FUNCIONES DISPONIBLES GLOBALMENTE
// ========================================

window.probarSubidaFotografia = probarSubidaFotografia;
window.quitarFotografia = quitarFotografia;

console.log('camera.js cargado correctamente');

console.log(
  'Función registrada:',
  typeof window.probarSubidaFotografia
);
