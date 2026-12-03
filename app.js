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
  contacto: { whatsapp: '573225288034', telefono: '573225288024', email: 'samemsoluciones@gmail.com', instagram: 'https://www.instagram.com/samemsoluciones', horario: 'Atención: 24 horas · 7 días a la semana', saludo: 'Hola Johnatan, quiero información sobre los servicios de SAMEM' }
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
  // Fusión superficial por rama: si la nube trae una rama vacía, no se pierde la local.
  var salida = JSON.parse(JSON.stringify(base));
  Object.keys(nuevo || {}).forEach(function (k) {
    var v = nuevo[k];
    if (v === null || v === undefined) return;
    if (Array.isArray(v) && v.length === 0) return;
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
    if (e.key === 'Escape') cerrarModal();
    // Foco atrapado dentro del modal mientras está abierto.
    if (e.key === 'Tab' && $('overlay') && $('overlay').classList.contains('activo')) {
      var focos = $('overlay').querySelectorAll('a[href],button:not([disabled]),input,textarea,select,[tabindex]:not([tabindex="-1"])');
      if (!focos.length) return;
      var primero = focos[0], ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  });

  var btnCompartir = $('btnCompartir');
  if (btnCompartir) btnCompartir.addEventListener('click', compartir);

  var anio = $('anio');
  if (anio) anio.textContent = new Date().getFullYear();

  initCarrusel();
  cargarContenido();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('service-worker.js').catch(function () {});
    });
  }
});
