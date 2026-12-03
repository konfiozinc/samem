'use strict';
/**
 * Tarjeta digital SAMEM — lógica y contenido.
 *
 * ORDEN DE CARGA DEL CONTENIDO (de más rápido a más fiable):
 *   1. `CONTENIDO_DEFECTO`, aquí dentro: la tarjeta funciona aunque no haya red.
 *   2. `data/contenido.json`: copia local que viaja con el sitio.
 *   3. Caché del navegador (localStorage): arranque instantáneo en visitas siguientes.
 *   4. Firebase RTDB (lectura REST, sin SDK): el contenido vivo que edita el
 *      cliente desde el panel. Llega un instante después y repinta.
 *
 * Se lee por la API REST de RTDB a propósito: cargar el SDK de Firebase serían
 * ~100 KB extra en una tarjeta, y el estándar de la agencia pide carga
 * instantánea. El panel de administración sí usa el SDK, pero ese no lo ve el
 * visitante.
 *
 * Los textos admiten **negritas** con doble asterisco.
 */

var CONFIG = {
  rutaContenidoLocal: 'data/contenido.json',
  rutaRTDB: 'https://el-titi-menu-default-rtdb.firebaseio.com/samem/contenido.json',
  claveCache: 'samem:contenido:v1',
  url: 'https://konfiozinc.github.io/samem/'
};

/* Copia de seguridad embebida: si falla todo lo demás, la tarjeta se ve igual. */
var CONTENIDO_DEFECTO = {
  hero: {
    nombre: 'SAMEM',
    tagline: 'Empresa de seguridad en el hogar',
    descripcion: 'Instalación, mantenimiento y reparación de cámaras, alarmas y plataformas de elevación vertical.',
    lema: '“Protegemos lo que más te importa”',
    estado: 'Disponible 24 horas · 7 días',
    logo: 'assets/img/logo.jpeg'
  },
  sobre: { texto: '', diferenciales: [] },
  servicios: [],
  porque: [],
  galeria: [],
  contacto: { whatsapp: '573225288034', telefono: '573225288024', email: 'samemsoluciones@gmail.com', instagram: 'https://www.instagram.com/samemsoluciones', horario: 'Atención: 24 horas · 7 días a la semana', saludo: 'Hola Johnatan, quiero información sobre los servicios de SAMEM', saludoVisita: 'Hola Johnatan, quiero solicitar una visita técnica para cotizar los servicios de SAMEM' }
};

var CONTENIDO = CONTENIDO_DEFECTO;
var iniciado = false;

/* ------------------------------ utilidades ------------------------------ */
function $(id) { return document.getElementById(id); }

/** Escapa HTML y luego convierte **negritas** en <strong>. */
function conNegritas(texto) {
  var seguro = String(texto == null ? '' : texto)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return seguro.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function escapar(t) {
  return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function enlaceWhatsApp() {
  var num = String(CONTENIDO.contacto.whatsapp || '').replace(/\D/g, '');
  var texto = CONTENIDO.contacto.saludo || 'Hola, quiero información sobre los servicios de SAMEM';
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(texto);
}
function enlaceLlamada() {
  return 'tel:+' + String(CONTENIDO.contacto.telefono || '').replace(/\D/g, '');
}

/* ------------------------------- pintado ------------------------------- */
function aplicarContenido() {
  var h = CONTENIDO.hero || {};
  if ($('hero-nombre')) $('hero-nombre').textContent = h.nombre || 'SAMEM';
  if ($('hero-tagline')) $('hero-tagline').textContent = h.tagline || '';
  if ($('hero-descripcion')) $('hero-descripcion').textContent = h.descripcion || '';
  if ($('hero-lema')) $('hero-lema').textContent = h.lema || '';
  if ($('hero-estado')) {
    var punto = $('hero-estado').querySelector('.punto');
    $('hero-estado').textContent = h.estado || '';
    if (punto) $('hero-estado').insertBefore(punto, $('hero-estado').firstChild);
  }
  var logo = document.querySelector('.hero .logo');
  if (logo && h.logo) { logo.src = h.logo; logo.alt = 'Logo de ' + (h.nombre || 'SAMEM'); }

  // Sobre SAMEM
  var sobreTexto = document.querySelector('.sobre-texto');
  if (sobreTexto && CONTENIDO.sobre) sobreTexto.innerHTML = conNegritas(CONTENIDO.sobre.texto);
  var dif = document.querySelector('.sobre-diferenciales');
  if (dif && Array.isArray(CONTENIDO.sobre && CONTENIDO.sobre.diferenciales)) {
    dif.innerHTML = CONTENIDO.sobre.diferenciales.map(function (d) {
      return '<div class="diferencial"><span class="icono">' + escapar(d.icono) + '</span><span>' +
        conNegritas(d.texto) + '</span></div>';
    }).join('');
  }

  // ¿Por qué SAMEM?
  var porque = document.querySelector('.porque');
  if (porque && Array.isArray(CONTENIDO.porque)) {
    porque.innerHTML = CONTENIDO.porque.map(function (t) {
      return '<li>✅ ' + conNegritas(t) + '</li>';
    }).join('');
  }

  // Contacto
  document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function (a) { a.href = enlaceWhatsApp(); });
  document.querySelectorAll('a[href^="tel:"]').forEach(function (a) { a.href = enlaceLlamada(); });
  var correo = document.querySelector('a[href^="mailto:"]');
  if (correo) correo.href = 'mailto:' + (CONTENIDO.contacto.email || '');
  var insta = document.querySelector('a[href*="instagram.com"]');
  if (insta) insta.href = CONTENIDO.contacto.instagram || insta.href;
  var horario = document.querySelector('.horario');
  if (horario) horario.textContent = '🕐 ' + (CONTENIDO.contacto.horario || '');

  // Botón de cotización: va DESPUÉS del bucle de WhatsApp para que use su
  // propio mensaje (visita técnica) y no el genérico.
  var cotizar = $('btnCotizar');
  if (cotizar) {
    var numero = String(CONTENIDO.contacto.whatsapp || '').replace(/\D/g, '');
    var mensaje = CONTENIDO.contacto.saludoVisita || 'Hola, quiero solicitar una visita técnica';
    cotizar.href = 'https://wa.me/' + numero + '?text=' + encodeURIComponent(mensaje);
  }

  construirServicios();
  construirGaleria();
}

/* Los carruseles se reconstruyen ENTEROS (pista + flechas + puntos) cada vez
   que llegan datos. Si solo se cambiara la pista, `initCarrusel` volvería a
   enganchar las flechas sobre los mismos botones y cada clic avanzaría dos
   veces. Al recrear el subárbol, los listeners viejos desaparecen con él. */
function navCarrusel(etiquetaPrev, etiquetaNext) {
  return '<div class="carrusel-nav">' +
    '<button class="carrusel-arrow prev" data-prev type="button" aria-label="' + etiquetaPrev + '">‹</button>' +
    '<div class="carrusel-dots" data-dots></div>' +
    '<button class="carrusel-arrow next" data-next type="button" aria-label="' + etiquetaNext + '">›</button>' +
    '</div>';
}

function construirServicios() {
  var root = document.querySelector('.carrusel-servicios');
  if (!root) return;
  var lista = Array.isArray(CONTENIDO.servicios) ? CONTENIDO.servicios : [];
  var botones = lista.map(function (s, i) {
    return '<button class="servicio" type="button" data-servicio="' + escapar(s.id || ('s' + i)) + '">' +
      '<span class="ico" aria-hidden="true">' + escapar(s.icono || '🔧') + '</span>' +
      '<span class="nombre">' + escapar(s.nombre || '') + '</span>' +
      '<span class="desc">' + escapar(s.resumen || '') + '</span>' +
      '<span class="flecha" aria-hidden="true">›</span></button>';
  }).join('');
  root.innerHTML = '<div class="servicios-track" data-track>' + botones + '</div>' +
    navCarrusel('Servicio anterior', 'Servicio siguiente');
}

function construirGaleria() {
  var root = document.querySelector('[data-carrusel][data-label="imagen"]');
  if (!root) return;
  var lista = Array.isArray(CONTENIDO.galeria) ? CONTENIDO.galeria : [];
  var slides = lista.map(function (g) {
    return '<div class="slide"><img src="' + escapar(g.imagen) + '" alt="' + escapar(g.alt || '') +
      '" loading="lazy" width="800" height="600"></div>';
  }).join('');
  root.innerHTML = '<div class="carrusel-track" data-track>' + slides + '</div>' +
    navCarrusel('Imagen anterior', 'Imagen siguiente');
}

/* -------------------------------- modal -------------------------------- */
function abrirModal() {
  $('overlay').classList.add('activo');
  document.body.style.overflow = 'hidden';
  ultimoEnfocado = document.activeElement;
}
function cerrarModal() {
  $('overlay').classList.remove('activo');
  document.body.style.overflow = '';
  if (ultimoEnfocado && ultimoEnfocado.focus) ultimoEnfocado.focus();
}
var ultimoEnfocado = null;

function abrirServicio(key) {
  var s = null;
  (CONTENIDO.servicios || []).forEach(function (x) { if (String(x.id) === String(key)) s = x; });
  if (!s) return;
  var msg = 'Hola, quiero información sobre ' + (s.titulo || s.nombre || '');
  var puntos = (s.puntos || []).map(function (p) { return '<li>' + escapar(p) + '</li>'; }).join('');
  var imgHtml = s.imagen
    ? '<img class="modal-img" src="' + escapar(s.imagen) + '" alt="' + escapar(s.titulo || s.nombre || '') + '" loading="lazy">'
    : '';
  $('modalBody').innerHTML =
    '<h3>' + escapar(s.titulo || s.nombre || '') + '</h3>' + imgHtml +
    '<p class="desc">' + escapar(s.descripcion || '') + '</p>' +
    '<ul class="puntos">' + puntos + '</ul>' +
    '<a class="boton-wa" href="https://wa.me/' + String(CONTENIDO.contacto.whatsapp || '').replace(/\D/g, '') +
    '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">💬 Consultar por WhatsApp</a>';
  abrirModal();
  $('btnCerrar').focus();
}

/* ------------------------------- compartir ------------------------------- */
function compartir() {
  var datos = {
    title: (CONTENIDO.hero.nombre || 'SAMEM') + ' · ' + (CONTENIDO.hero.tagline || ''),
    text: CONTENIDO.hero.descripcion || '',
    url: CONFIG.url
  };
  if (navigator.share) {
    navigator.share(datos).catch(function () { /* el usuario canceló */ });
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(CONFIG.url).then(function () {
      aviso('Enlace copiado');
    }).catch(function () { prompt('Copia el enlace:', CONFIG.url); });
  } else {
    prompt('Copia el enlace:', CONFIG.url);
  }
}
function aviso(texto) {
  var t = $('avisoFlotante');
  if (!t) { return; }
  t.textContent = texto;
  t.classList.add('visible');
  setTimeout(function () { t.classList.remove('visible'); }, 2200);
}

/* -------------------------------- lightbox -------------------------------- */
/**
 * Galería a pantalla completa. Reutiliza el patrón del modal de servicios:
 * overlay, cierre con Escape, foco atrapado y devolución del foco al cerrar.
 */
var lbIndice = 0;
var lbFocoPrevio = null;

function lbLista() {
  return Array.isArray(CONTENIDO.galeria) ? CONTENIDO.galeria : [];
}
function lbActivo() {
  var c = $('lightbox');
  return !!(c && c.classList.contains('activo'));
}
function abrirLightbox(indice) {
  var lista = lbLista();
  var caja = $('lightbox');
  if (!lista.length || !caja) return;
  lbIndice = ((indice % lista.length) + lista.length) % lista.length;
  lbFocoPrevio = document.activeElement;
  caja.classList.add('activo');
  caja.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  pintarLightbox();
  var cerrar = $('lbCerrar');
  if (cerrar) cerrar.focus();
}
function pintarLightbox() {
  var lista = lbLista();
  var foto = lista[lbIndice] || {};
  var img = $('lbImagen');
  if (img) {
    img.src = foto.imagen || '';
    img.alt = foto.alt || 'Foto de instalación de SAMEM';
  }
  var pie = $('lbPie');
  if (pie) pie.textContent = foto.alt || '';
  var contador = $('lbContador');
  if (contador) contador.textContent = (lbIndice + 1) + ' / ' + lista.length;
  // Con una sola foto no tiene sentido enseñar flechas.
  var simple = lista.length < 2;
  ['lbPrev', 'lbNext'].forEach(function (id) {
    var b = $(id);
    if (b) b.hidden = simple;
  });
}
function cerrarLightbox() {
  var caja = $('lightbox');
  if (!caja || !caja.classList.contains('activo')) return;
  caja.classList.remove('activo');
  caja.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (lbFocoPrevio && lbFocoPrevio.focus) lbFocoPrevio.focus();
}
function moverLightbox(delta) {
  var lista = lbLista();
  if (lista.length < 2) return;
  lbIndice = ((lbIndice + delta) % lista.length + lista.length) % lista.length;
  pintarLightbox();
}

/* -------------------------------- carrusel -------------------------------- */
function initCarrusel() {
  document.querySelectorAll('[data-carrusel]').forEach(function (root) {
    var track = root.querySelector('[data-track]');
    var dotsWrap = root.querySelector('[data-dots]');
    var prev = root.querySelector('[data-prev]');
    var next = root.querySelector('[data-next]');
    if (!track) return;
    var slides = Array.prototype.slice.call(track.children);
    if (!slides.length) return;
    var label = root.getAttribute('data-label') || 'elemento';
    var auto = root.hasAttribute('data-autoplay');
    var menosMovimiento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var dots = [];
    var current = 0;
    var autoTimer = null;

    function goTo(i) {
      var n = slides.length;
      current = ((i % n) + n) % n;
      var left = slides[current].offsetLeft - track.offsetLeft - (track.clientWidth - slides[current].clientWidth) / 2;
      track.scrollTo({ left: Math.max(0, left), behavior: menosMovimiento ? 'auto' : 'smooth' });
      dots.forEach(function (d, idx) { d.classList.toggle('active', idx === current); });
    }
    function startAuto() {
      // Con «reducir movimiento» activado no se mueve solo.
      if (!auto || menosMovimiento) return;
      stopAuto();
      autoTimer = setInterval(function () { goTo(current + 1); }, 4000);
    }
    function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }

    if (dotsWrap) {
      dotsWrap.innerHTML = '';
      slides.forEach(function (_, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'dot' + (idx === 0 ? ' active' : '');
        var pre = label === 'imagen' ? 'a la imagen' : (label === 'servicio' ? 'al servicio' : 'al ' + label);
        b.setAttribute('aria-label', 'Ir ' + pre + ' ' + (idx + 1));
        b.addEventListener('click', function () { goTo(idx); startAuto(); });
        dotsWrap.appendChild(b);
        dots.push(b);
      });
    }
    if (prev) prev.addEventListener('click', function () { goTo(current - 1); startAuto(); });
    if (next) next.addEventListener('click', function () { goTo(current + 1); startAuto(); });

    if (auto) {
      root.addEventListener('mouseenter', stopAuto);
      root.addEventListener('mouseleave', startAuto);
      root.addEventListener('touchstart', stopAuto, { passive: true });
      root.addEventListener('touchend', startAuto, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { if (en.isIntersecting) startAuto(); else stopAuto(); });
        }, { threshold: 0.3 }).observe(root);
      } else { startAuto(); }
    }

    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var mid = track.scrollLeft + track.clientWidth / 2;
        var best = 0, bestDist = Infinity;
        slides.forEach(function (s, idx) {
          var c = s.offsetLeft - track.offsetLeft + s.clientWidth / 2;
          var d = Math.abs(c - mid);
          if (d < bestDist) { bestDist = d; best = idx; }
        });
        current = best;
        dots.forEach(function (d, idx) { d.classList.toggle('active', idx === best); });
        ticking = false;
      });
    }, { passive: true });
  });
}

/* --------------------------- carga del contenido --------------------------- */
function leerCache() {
  try {
    var crudo = localStorage.getItem(CONFIG.claveCache);
    return crudo ? JSON.parse(crudo) : null;
  } catch (e) { return null; }
}
function guardarCache(c) {
  try { localStorage.setItem(CONFIG.claveCache, JSON.stringify(c)); } catch (e) { /* modo privado */ }
}

function fusionar(base, nuevo) {
  // Fusión por ramas. Las ramas con forma de objeto (hero, sobre, contacto) se
  // completan CAMPO A CAMPO: si mañana se añade un campo nuevo y la nube aún no
  // lo tiene, no se pierde (antes la rama de la nube la reemplazaba entera y el
  // campo nuevo caía al texto de emergencia). Los arrays se toman del que más
  // manda solo si traen contenido, y los vacíos no borran nada.
  var salida = JSON.parse(JSON.stringify(base));
  Object.keys(nuevo || {}).forEach(function (k) {
    var v = nuevo[k];
    if (v === null || v === undefined) return;
    if (Array.isArray(v)) {
      if (v.length) salida[k] = v;
      return;
    }
    if (typeof v === 'object' && salida[k] && typeof salida[k] === 'object' && !Array.isArray(salida[k])) {
      Object.keys(v).forEach(function (kk) {
        if (v[kk] === null || v[kk] === undefined) return;
        salida[k][kk] = v[kk];
      });
      return;
    }
    salida[k] = v;
  });
  return salida;
}

function aplicarYRepintar(c, origen) {
  CONTENIDO = fusionar(CONTENIDO_DEFECTO, c);
  aplicarContenido();
  initCarrusel();
  iniciado = true;
  if (origen !== 'cache') guardarCache(CONTENIDO);
}

function cargarContenido() {
  // 1. Caché: aparece al instante en visitas repetidas.
  var cache = leerCache();
  if (cache) aplicarYRepintar(cache, 'cache');

  // 2. Copia local que viaja con el sitio.
  fetch(CONFIG.rutaContenidoLocal, { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (local) {
      if (local) aplicarYRepintar(local, 'local');
      // 3. Nube: el contenido que edita el cliente desde el panel.
      return fetch(CONFIG.rutaRTDB, { cache: 'no-store' });
    })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (nube) {
      if (nube && Object.keys(nube).length) aplicarYRepintar(nube, 'nube');
    })
    .catch(function () {
      // Sin red o sin permisos: la tarjeta ya está pintada con el respaldo local.
    });
}

/* ------------------------------ scroll reveal ------------------------------ */
/**
 * Muestra las secciones con una entrada suave al entrar en pantalla.
 *
 * Tres salvaguardas, porque un reveal mal hecho rompe la tarjeta:
 *   1. Si el visitante pide «reducir movimiento», se revela TODO al instante
 *      (el CSS además fuerza opacity:1, así que nunca queda nada invisible).
 *   2. Si el navegador no trae IntersectionObserver, también se revela todo.
 *   3. La clase `.js` la pone un script en el <head>: sin JavaScript no existe
 *      y por tanto el CSS ni siquiera oculta los elementos.
 */
function initRevelar() {
  var nodos = document.querySelectorAll('[data-revelar]');
  if (!nodos.length) return;

  var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducir || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(nodos, function (n) { n.classList.add('revelado'); });
    return;
  }

  var observador = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.classList.add('revelado');
        observador.unobserve(e.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });

  Array.prototype.forEach.call(nodos, function (n) { observador.observe(n); });
}

/* -------------------------------- arranque -------------------------------- */
document.addEventListener('DOMContentLoaded', function () {
  aplicarContenido();

  // Un solo listener delegado: los botones de servicio se recrean cada vez que
  // llegan datos, así que engancharlos uno a uno se perdería (o duplicaría).
  var carruselServicios = document.querySelector('.carrusel-servicios');
  if (carruselServicios) {
    carruselServicios.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.servicio') : null;
      if (b) abrirServicio(b.getAttribute('data-servicio'));
    });
  }

  var btnCerrar = $('btnCerrar');
  if (btnCerrar) btnCerrar.addEventListener('click', cerrarModal);
  if ($('overlay')) $('overlay').addEventListener('click', function (e) { if (e.target === this) cerrarModal(); });
  document.addEventListener('keydown', function (e) {
    var enLightbox = lbActivo();
    var enModal = $('overlay') && $('overlay').classList.contains('activo');

    if (e.key === 'Escape') {
      if (enLightbox) cerrarLightbox();
      else cerrarModal();
      return;
    }
    // Flechas para pasar de foto, solo dentro de la galería.
    if (enLightbox && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      moverLightbox(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    // Foco atrapado: en el diálogo que esté abierto (lightbox tiene prioridad).
    if (e.key === 'Tab') {
      var contenedor = enLightbox ? $('lightbox') : (enModal ? $('overlay') : null);
      if (!contenedor) return;
      var focos = contenedor.querySelectorAll('a[href],button:not([disabled]),input,textarea,select,[tabindex]:not([tabindex="-1"])');
      if (!focos.length) return;
      var visibles = Array.prototype.filter.call(focos, function (b) { return !b.hidden && b.offsetParent !== null; });
      if (!visibles.length) return;
      var primero = visibles[0];
      var ultimo = visibles[visibles.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  });

  /* ---------------------------- lightbox: enlaces ---------------------------- */
  var galeria = document.querySelector('[data-carrusel][data-label="imagen"]');
  if (galeria) {
    // Se distingue toque de arrastre: si el dedo se movió, NO se abre la foto
    // (el gesto era pasar de imagen en el carrusel).
    var xToque = null;
    var arrastro = false;
    galeria.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) { xToque = e.touches[0].clientX; arrastro = false; }
    }, { passive: true });
    galeria.addEventListener('touchmove', function (e) {
      if (xToque !== null && e.touches.length === 1 && Math.abs(e.touches[0].clientX - xToque) > 10) arrastro = true;
    }, { passive: true });
    // Delegado: las fotos se reconstruyen al llegar datos, así que enganchar
    // cada una se perdería.
    galeria.addEventListener('click', function (e) {
      if (arrastro) { arrastro = false; return; }
      var slide = e.target.closest ? e.target.closest('.slide') : null;
      if (!slide) return;
      var slides = Array.prototype.slice.call(galeria.querySelectorAll('.slide'));
      var indice = slides.indexOf(slide);
      if (indice >= 0) abrirLightbox(indice);
    });
  }

  if ($('lbCerrar')) $('lbCerrar').addEventListener('click', cerrarLightbox);
  if ($('lbPrev')) $('lbPrev').addEventListener('click', function () { moverLightbox(-1); });
  if ($('lbNext')) $('lbNext').addEventListener('click', function () { moverLightbox(1); });
  if ($('lightbox')) {
    // Cerrar al tocar el fondo (no la foto ni los botones).
    $('lightbox').addEventListener('click', function (e) { if (e.target === this) cerrarLightbox(); });
    // Deslizar con el dedo dentro de la galería.
    var lbx = null, lby = null;
    $('lightbox').addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) { lbx = e.touches[0].clientX; lby = e.touches[0].clientY; }
    }, { passive: true });
    $('lightbox').addEventListener('touchend', function (e) {
      if (lbx === null) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - lbx;
      var dy = t.clientY - lby;
      lbx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) moverLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  var btnCompartir = $('btnCompartir');
  if (btnCompartir) btnCompartir.addEventListener('click', compartir);

  var anio = $('anio');
  if (anio) anio.textContent = new Date().getFullYear();

  initCarrusel();
  initRevelar();
  cargarContenido();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('service-worker.js').catch(function () {});
    });
  }
});
