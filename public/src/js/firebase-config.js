
'use strict';

// ========================================
// CONFIGURACIÓN FIREBASE - UTEQGRAM
// ========================================

var firebaseConfig = {
  apiKey: "AIzaSyDN65FMbR4MOSUhUur1-P0gZHuuDsieqRM",
  authDomain: "uteqgram-1d226.firebaseapp.com",
  databaseURL: "https://uteqgram-1d226-default-rtdb.firebaseio.com",
  projectId: "uteqgram-1d226",
  storageBucket: "uteqgram-1d226.firebasestorage.app",
  messagingSenderId: "603083743502",
 appId: "1:603083743502:web:0e031a2b03d9308739775f"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);

// Servicios que utilizaremos
var firebaseAuth = firebase.auth();
var firebaseStorage = firebase.storage();


/* ========================================
   AUTENTICACIÓN ANÓNIMA - UTEQGRAM
======================================== */

var usuarioFirebasePromise = firebaseAuth
  .signInAnonymously()
  .then(function(resultado) {

    console.log(
      'Usuario anónimo autenticado correctamente'
    );

    console.log(
      'UID:',
      resultado.user.uid
    );

    return resultado.user;

  })
  .catch(function(error) {

    console.error(
      'Error de autenticación Firebase:',
      error.code,
      error.message
    );

    throw error;
  });


console.log('Firebase inicializado correctamente');
