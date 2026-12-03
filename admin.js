'use strict';
/**
 * Panel de administración — SAMEM
 *
 * Permite al cliente editar TODO el contenido de su tarjeta: portada, texto de
 * presentación, servicios (con sus fichas), galería y datos de contacto.
 *
 * Cómo funciona:
 *   1. Entra con correo y contraseña (Firebase Auth).
 *   2. Lee el contenido de la base (nodo /samem/contenido). Si aún no existe,
 *      arranca con la copia local `data/contenido.json`.
 *   3. Al guardar, escribe el contenido completo en ese nodo. La tarjeta
 *      pública lo lee de ahí y lo muestra.
 *
 * Las imágenes NO van a Firebase: se suben a Cloudinary (regla de la agencia).
 */
(function () {
  var cfg = window.ADMIN_CONFIG;

  var auth = null;
  var db = null;
  var CONTENIDO = null;      // contenido en memoria
  var sinConexion = false;    // true si no se pudo leer la nube
  var sucio = false;          // hay cambios sin guardar

  function $(id) { return document.getElementById(id); }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }

  var temporizador = null;
  function toast(texto) {
    var t = $('toast');
    t.textContent = texto;
    t.classList.add('visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { t.classList.remove('visible'); }, 2600);
  }

  function estado(texto, tipo) {
    var e = $('estado');
    e.textContent = texto || '';
    e.className = 'estado' + (tipo ? ' ' + tipo : '');
  }

  function marcarSucio() {
    sucio = true;
    estado('Cambios sin guardar', '');
  }

  /* ============================ FIREBASE ============================ */
  function iniciarFirebase() {
    if (typeof firebase === 'undefined') {
      $('loginError').textContent = 'No se pudo cargar Firebase. Revisa tu conexión y recarga.';
      return false;
    }
    firebase.initializeApp(cfg.firebase);
    auth = firebase.auth();
    db = firebase.database();
    return true;
  }

  function leerNube() {
    // Se clona el valor: el objeto que devuelve Firebase no debe mutarse.
    return db.ref(cfg.ruta).once('value').then(function (snap) {
      var v = snap.val();
      return v ? JSON.parse(JSON.stringify(v)) : null;
    });
  }

  function leerLocal() {
    return fetch('data/contenido.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('no se pudo leer data/contenido.json');
      return r.json();
    });
  }

  /* ============================== CARGA ============================== */
  function cargar() {
    estado('Cargando contenido…');
    leerNube()
      .then(function (nube) {
        sinConexion = false;
        $('avisoLocal').hidden = true;
        if (nube) return nube;
        // Primer arranque: la base está vacía, se siembra con la copia local.
        return leerLocal();
      })
      .catch(function () {
        sinConexion = true;
        $('avisoLocal').hidden = false;
        return leerLocal();
      })
      .then(function (c) {
        CONTENIDO = normalizar(c);
        pintar();
        estado(sinConexion ? 'Modo local (sin conexión)' : 'Contenido cargado', sinConexion ? '' : 'ok');
        sucio = false;
      })
      .catch(function (e) {
        estado('No se pudo cargar: ' + e.message, 'error');
      });
  }

  /** Garantiza que existan todas las ramas para que el formulario no rompa. */
  function normalizar(c) {
    c = clonar(c || {});
    c.hero = c.hero || {};
    c.sobre = c.sobre || {};
    c.sobre.diferenciales = Array.isArray(c.sobre.diferenciales) ? c.sobre.diferenciales : [];
    c.servicios = Array.isArray(c.servicios) ? c.servicios : [];
    c.galeria = Array.isArray(c.galeria) ? c.galeria : [];
    c.porque = Array.isArray(c.porque) ? c.porque : [];
    c.contacto = c.contacto || {};
    return c;
  }

  /* ============================== PINTAR ============================== */
  function pintar() {
    // Campos simples declarados con data-campo="rama.campo".
    var campos = document.querySelectorAll('[data-campo]');
    for (var i = 0; i < campos.length; i++) {
      var ruta = campos[i].getAttribute('data-campo').split('.');
      var v = CONTENIDO;
      for (var j = 0; j < ruta.length && v; j++) v = v[ruta[j]];
      campos[i].value = (v === undefined || v === null) ? '' : v;
    }
    pintarLogo();
    pintarDiferenciales();
    pintarServicios();
    pintarGaleria();
    revisarNumeros();
  }

  function pintarLogo() {
    var cont = $('vista-logo');
    cont.innerHTML = '';
    if (CONTENIDO.hero.logo) {
      var img = document.createElement('img');
      img.src = CONTENIDO.hero.logo;
      img.alt = 'Logo actual';
      cont.appendChild(img);
    } else {
      var sin = document.createElement('div');
      sin.className = 'sin';
      sin.textContent = 'Sin logo';
      cont.appendChild(sin);
    }
    var borrar = document.createElement('button');
    borrar.type = 'button';
    borrar.className = 'btn btn-peligro';
    borrar.textContent = 'Quitar logo';
    borrar.addEventListener('click', function () {
      CONTENIDO.hero.logo = '';
      pintarLogo();
      marcarSucio();
    });
    cont.appendChild(borrar);
  }

  function pintarDiferenciales() {
    var cont = $('lista-diferenciales');
    cont.innerHTML = '';
    CONTENIDO.sobre.diferenciales.forEach(function (d, idx) {
      var fila = document.createElement('div');
      fila.className = 'fila tres';
      fila.style.marginBottom = '.5rem';

      var c1 = document.createElement('div');
      c1.innerHTML = '<label>Icono</label>';
      var i1 = document.createElement('input');
      i1.value = d.icono || '';
      i1.maxLength = 4;
      i1.style.width = '90px';
      i1.addEventListener('input', function () { d.icono = i1.value; marcarSucio(); });
      c1.appendChild(i1);

      var c2 = document.createElement('div');
      c2.innerHTML = '<label>Texto</label>';
      var i2 = document.createElement('input');
      i2.value = d.texto || '';
      i2.addEventListener('input', function () { d.texto = i2.value; marcarSucio(); });
      c2.appendChild(i2);

      fila.appendChild(c1);
      fila.appendChild(c2);
      cont.appendChild(fila);
    });
  }

  function pintarServicios() {
    var cont = $('lista-servicios');
    cont.innerHTML = '';
    CONTENIDO.servicios.forEach(function (s, idx) {
      cont.appendChild(bloqueServicio(s, idx));
    });
  }

  function bloqueServicio(s, idx) {
    var caja = document.createElement('div');
    caja.className = 'tarjeta-item';

    var cab = document.createElement('header');
    var titulo = document.createElement('strong');
    titulo.textContent = (idx + 1) + '. ' + (s.nombre || 'Servicio sin nombre');
    cab.appendChild(titulo);

    var acciones = document.createElement('div');
    acciones.className = 'acciones';
    acciones.appendChild(boton('↑', 'Subir', function () { moverItem(CONTENIDO.servicios, idx, -1); }));
    acciones.appendChild(boton('↓', 'Bajar', function () { moverItem(CONTENIDO.servicios, idx, 1); }));
    acciones.appendChild(boton('Eliminar', 'Eliminar este servicio', function () {
      if (!confirm('¿Eliminar «' + (s.nombre || 'servicio') + '»? Se quitará de la tarjeta al guardar.')) return;
      CONTENIDO.servicios.splice(idx, 1);
      pintarServicios();
      marcarSucio();
    }, 'btn-peligro'));
    cab.appendChild(acciones);
    caja.appendChild(cab);

    caja.appendChild(campo('Nombre en la lista', s.nombre, function (v) { s.nombre = v; marcarSucio(); }));
    caja.appendChild(campo('Frase corta', s.resumen, function (v) { s.resumen = v; marcarSucio(); }));
    caja.appendChild(campo('Título de la ficha', s.titulo, function (v) { s.titulo = v; marcarSucio(); }));
    caja.appendChild(campo('Descripción de la ficha', s.descripcion, function (v) { s.descripcion = v; marcarSucio(); }, true));
    caja.appendChild(campo('Puntos de la ficha (uno por línea)', (s.puntos || []).join('\n'), function (v) {
      s.puntos = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      marcarSucio();
    }, true));

    // Imagen del servicio
    var et = document.createElement('label');
    et.textContent = 'Imagen de la ficha';
    caja.appendChild(et);
    var vista = document.createElement('div');
    vista.className = 'vista-img';
    if (s.imagen) {
      var im = document.createElement('img');
      im.src = s.imagen;
      im.alt = 'Imagen actual del servicio';
      vista.appendChild(im);
    } else {
      var sin = document.createElement('div');
      sin.className = 'sin';
      sin.textContent = 'Sin imagen';
      vista.appendChild(sin);
    }
    caja.appendChild(vista);
    caja.appendChild(subidorImagen(function (url) {
      s.imagen = url;
      pintarServicios();
      marcarSucio();
      toast('Imagen subida');
    }));

    return caja;
  }

  function pintarGaleria() {
    var cont = $('lista-galeria');
    cont.innerHTML = '';
    CONTENIDO.galeria.forEach(function (g, idx) {
      var caja = document.createElement('div');
      caja.className = 'tarjeta-item';

      var cab = document.createElement('header');
      var t = document.createElement('strong');
      t.textContent = 'Foto ' + (idx + 1);
      cab.appendChild(t);
      var acc = document.createElement('div');
      acc.className = 'acciones';
      acc.appendChild(boton('↑', 'Subir', function () { moverItem(CONTENIDO.galeria, idx, -1); }));
      acc.appendChild(boton('↓', 'Bajar', function () { moverItem(CONTENIDO.galeria, idx, 1); }));
      acc.appendChild(boton('Eliminar', 'Eliminar esta foto', function () {
        if (!confirm('¿Eliminar esta foto de la galería?')) return;
        CONTENIDO.galeria.splice(idx, 1);
        pintarGaleria();
        marcarSucio();
      }, 'btn-peligro'));
      cab.appendChild(acc);
      caja.appendChild(cab);

      var vista = document.createElement('div');
      vista.className = 'vista-img';
      if (g.imagen) {
        var im = document.createElement('img');
        im.src = g.imagen;
        im.alt = 'Foto actual';
        vista.appendChild(im);
      } else {
        var sin = document.createElement('div');
        sin.className = 'sin';
        sin.textContent = 'Sin foto';
        vista.appendChild(sin);
      }
      caja.appendChild(vista);

      caja.appendChild(campo('Texto alternativo (describe la foto)', g.alt, function (v) { g.alt = v; marcarSucio(); }));
      caja.appendChild(subidorImagen(function (url) {
        g.imagen = url;
        pintarGaleria();
        marcarSucio();
        toast('Foto subida');
      }));

      cont.appendChild(caja);
    });
  }

  /* --------------------------- utilidades UI --------------------------- */
  function boton(texto, etiqueta, alPulsar, clase) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ' + (clase || 'btn-sec');
    b.textContent = texto;
    b.setAttribute('aria-label', etiqueta);
    b.addEventListener('click', alPulsar);
    return b;
  }

  function campo(etiqueta, valor, alCambiar, multilinea) {
    var caja = document.createElement('div');
    var l = document.createElement('label');
    l.textContent = etiqueta;
    caja.appendChild(l);
    var el = document.createElement(multilinea ? 'textarea' : 'input');
    el.value = valor === undefined || valor === null ? '' : valor;
    el.addEventListener('input', function () { alCambiar(el.value); });
    caja.appendChild(el);
    return caja;
  }

  function subidorImagen(alSubir) {
    var caja = document.createElement('div');
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.style.marginTop = '.5rem';
    inp.addEventListener('change', function () {
      var archivo = inp.files && inp.files[0];
      if (!archivo) return;
      toast('Subiendo imagen…');
      subirCloudinary(archivo)
        .then(alSubir)
        .catch(function (e) { toast('Error al subir: ' + e.message); });
    });
    caja.appendChild(inp);
    return caja;
  }

  function moverItem(lista, idx, delta) {
    var destino = idx + delta;
    if (destino < 0 || destino >= lista.length) return;
    var tmp = lista[idx];
    lista[idx] = lista[destino];
    lista[destino] = tmp;
    pintar();
    marcarSucio();
  }

  function revisarNumeros() {
    var wa = (CONTENIDO.contacto.whatsapp || '').replace(/\D/g, '');
    var tel = (CONTENIDO.contacto.telefono || '').replace(/\D/g, '');
    $('aviso-numeros').hidden = !(wa && tel && wa !== tel);
  }

  /* =========================== CLOUDINARY =========================== */
  function subirCloudinary(archivo) {
    var datos = new FormData();
    datos.append('file', archivo);
    datos.append('upload_preset', cfg.cloudinary.uploadPreset);
    return fetch('https://api.cloudinary.com/v1_1/' + cfg.cloudinary.cloudName + '/image/upload', {
      method: 'POST',
      body: datos
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.secure_url) {
          throw new Error((d && d.error && d.error.message) || 'Cloudinary rechazó la imagen');
        }
        return d.secure_url;
      });
  }

  /* ============================= GUARDAR ============================= */
  function recoger() {
    var campos = document.querySelectorAll('[data-campo]');
    for (var i = 0; i < campos.length; i++) {
      var ruta = campos[i].getAttribute('data-campo').split('.');
      var obj = CONTENIDO;
      for (var j = 0; j < ruta.length - 1; j++) obj = obj[ruta[j]];
      obj[ruta[ruta.length - 1]] = campos[i].type === 'email'
        ? campos[i].value.trim()
        : campos[i].value;
    }
    // Limpieza de los números: solo dígitos.
    CONTENIDO.contacto.whatsapp = (CONTENIDO.contacto.whatsapp || '').replace(/\D/g, '');
    CONTENIDO.contacto.telefono = (CONTENIDO.contacto.telefono || '').replace(/\D/g, '');
  }

  function guardar() {
    recoger();
    if (sinConexion) {
      estado('Sin conexión: no se puede publicar', 'error');
      toast('No hay conexión con el servidor');
      return;
    }
    if (!CONTENIDO.servicios.length) {
      toast('Debe haber al menos un servicio');
      return;
    }
    CONTENIDO.actualizado = new Date().toISOString().slice(0, 10);
    estado('Guardando…');
    db.ref(cfg.ruta)
      .set(JSON.parse(JSON.stringify(CONTENIDO)))
      .then(function () {
        sucio = false;
        estado('Guardado ✓ publicado', 'ok');
        toast('Cambios publicados');
      })
      .catch(function (e) {
        estado('No se pudo guardar: ' + e.message, 'error');
        toast('Error al guardar');
      });
  }

  function descargarCopia() {
    recoger();
    var blob = new Blob([JSON.stringify(CONTENIDO, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'samem-contenido-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ============================== SESIÓN ============================== */
  function entrar(email, clave) {
    $('loginError').textContent = '';
    $('btnEntrar').disabled = true;
    auth.signInWithEmailAndPassword(email, clave)
      .catch(function (e) {
        var m = {
          'auth/invalid-email': 'Ese correo no parece válido.',
          'auth/user-not-found': 'No existe una cuenta con ese correo.',
          'auth/wrong-password': 'La contraseña no es correcta.',
          'auth/invalid-credential': 'Correo o contraseña incorrectos.',
          'auth/too-many-requests': 'Demasiados intentos. Espera un momento.'
        }[e.code];
        $('loginError').textContent = m || ('No se pudo entrar: ' + e.message);
      })
      .then(function () { $('btnEntrar').disabled = false; });
  }

  function alCambiarSesion(usuario) {
    if (!usuario) {
      $('login').style.display = 'grid';
      $('panel').style.display = 'none';
      CONTENIDO = null;
      return;
    }
    var correo = (usuario.email || '').toLowerCase();
    var permitido = (cfg.adminEmails || []).map(function (x) { return x.toLowerCase(); });
    if (permitido.length && permitido.indexOf(correo) === -1) {
      $('login').style.display = 'grid';
      $('panel').style.display = 'none';
      $('loginError').textContent = 'La cuenta ' + usuario.email + ' no tiene permiso para editar esta tarjeta.';
      auth.signOut();
      return;
    }
    $('login').style.display = 'none';
    $('panel').style.display = 'block';
    $('quien').textContent = usuario.email;
    cargar();
  }

  /* ========================= CAMBIAR CONTRASEÑA ========================= */
  function abrirClave() {
    $('claveError').textContent = '';
    $('claveOk').textContent = '';
    $('formClave').reset();
    $('modalClave').hidden = false;
    $('clave-actual').focus();
  }
  function cerrarClave() {
    $('modalClave').hidden = true;
  }

  function cambiarClave(evento) {
    if (evento) evento.preventDefault();
    var err = $('claveError');
    var bien = $('claveOk');
    err.textContent = '';
    bien.textContent = '';

    var actual = $('clave-actual').value;
    var nueva = $('clave-nueva').value;
    var repetir = $('clave-repetir').value;
    var usuario = auth && auth.currentUser;

    if (!usuario) { err.textContent = 'La sesión se cerró. Vuelve a entrar.'; return; }
    if (!actual) { err.textContent = 'Escribe tu contraseña actual.'; return; }
    if (nueva.length < 8) { err.textContent = 'La contraseña nueva debe tener al menos 8 caracteres.'; return; }
    if (nueva !== repetir) { err.textContent = 'Las dos contraseñas nuevas no coinciden.'; return; }
    if (nueva === actual) { err.textContent = 'La contraseña nueva debe ser distinta de la actual.'; return; }

    var boton = $('btnCambiarClave');
    boton.disabled = true;
    boton.textContent = 'Cambiando…';

    // Firebase exige un inicio de sesión reciente para cambiar la contraseña,
    // así que primero se confirma la actual y luego se cambia. Esto también
    // evita que alguien la cambie dejando la sesión abierta en un equipo ajeno.
    var credencial = firebase.auth.EmailAuthProvider.credential(usuario.email, actual);
    usuario.reauthenticateWithCredential(credencial)
      .then(function () { return usuario.updatePassword(nueva); })
      .then(function () {
        $('formClave').reset();
        bien.textContent = 'Contraseña cambiada ✓ Úsala la próxima vez que entres.';
        toast('Contraseña actualizada');
        setTimeout(cerrarClave, 2400);
      })
      .catch(function (e) {
        var mensajes = {
          'auth/wrong-password': 'La contraseña actual no es correcta.',
          'auth/invalid-credential': 'La contraseña actual no es correcta.',
          'auth/weak-password': 'La contraseña nueva es demasiado débil.',
          'auth/too-many-requests': 'Demasiados intentos. Espera un momento y vuelve a probar.',
          'auth/network-request-failed': 'Sin conexión. Revisa tu internet e inténtalo otra vez.',
          'auth/requires-recent-login': 'Por seguridad, cierra sesión, vuelve a entrar y repite el cambio.'
        };
        err.textContent = mensajes[e.code] || ('No se pudo cambiar: ' + e.message);
      })
      .then(function () {
        boton.disabled = false;
        boton.textContent = 'Cambiar contraseña';
      });
  }

  /* ============================== ARRANQUE ============================== */
  document.addEventListener('DOMContentLoaded', function () {
    if (!iniciarFirebase()) return;

    $('formLogin').addEventListener('submit', function (e) {
      e.preventDefault();
      entrar($('email').value.trim(), $('password').value);
    });
    $('btnSalir').addEventListener('click', function () {
      if (sucio && !confirm('Hay cambios sin guardar. ¿Salir igualmente?')) return;
      auth.signOut();
    });

    // Cambiar contraseña
    $('btnClave').addEventListener('click', abrirClave);
    $('btnCancelarClave').addEventListener('click', cerrarClave);
    $('formClave').addEventListener('submit', cambiarClave);
    $('modalClave').addEventListener('click', function (e) { if (e.target === this) cerrarClave(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarClave(); });
    $('btnGuardar').addEventListener('click', guardar);
    $('btnDescargar').addEventListener('click', descargarCopia);

    $('btnAddServicio').addEventListener('click', function () {
      CONTENIDO.servicios.push({
        id: 'servicio-' + Date.now(),
        icono: '🔧',
        nombre: 'Servicio nuevo',
        resumen: '',
        titulo: 'Servicio nuevo',
        descripcion: '',
        puntos: [],
        imagen: ''
      });
      pintarServicios();
      marcarSucio();
    });
    $('btnAddFoto').addEventListener('click', function () {
      CONTENIDO.galeria.push({ imagen: '', alt: '' });
      pintarGaleria();
      marcarSucio();
    });
    $('subir-logo').addEventListener('change', function (e) {
      var archivo = e.target.files && e.target.files[0];
      if (!archivo) return;
      toast('Subiendo logo…');
      subirCloudinary(archivo).then(function (url) {
        CONTENIDO.hero.logo = url;
        pintarLogo();
        marcarSucio();
        toast('Logo subido');
      }).catch(function (err) { toast('Error al subir: ' + err.message); });
    });

    // Cambios en los campos simples.
    document.querySelectorAll('[data-campo]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        marcarSucio();
        if (inp.id === 'c-whatsapp' || inp.id === 'c-telefono') {
          var wa = ($('c-whatsapp').value || '').replace(/\D/g, '');
          var tel = ($('c-telefono').value || '').replace(/\D/g, '');
          $('aviso-numeros').hidden = !(wa && tel && wa !== tel);
        }
      });
    });

    // Pestañas.
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        document.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
        document.querySelectorAll('.panel-seccion').forEach(function (s) { s.classList.remove('activa'); });
        tab.setAttribute('aria-selected', 'true');
        $('sec-' + tab.getAttribute('data-tab')).classList.add('activa');
      });
    });

    // Aviso al cerrar con cambios sin guardar.
    window.addEventListener('beforeunload', function (e) {
      if (!sucio) return;
      e.preventDefault();
      e.returnValue = '';
    });

    auth.onAuthStateChanged(alCambiarSesion);
  });
})();
