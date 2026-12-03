# Guía del panel · Tarjeta SAMEM

Esta guía es para SAMEM. Explica cómo cambiar el contenido de la tarjeta sin depender de
nadie.

---

## 1 · Cómo entrar

1. Abre **https://konfiozinc.github.io/samem/admin.html**
2. Escribe tu **correo** y tu **contraseña**.
3. Pulsa **Entrar**.

Si olvidas la contraseña, escríbenos: no hay recuperación automática.

> La página del panel **no aparece en Google** y nadie sin tu correo puede editar.

---

## 2 · Qué puedes cambiar

El panel tiene cinco pestañas:

| Pestaña | Qué editas |
|---|---|
| **Portada** | El nombre, la frase corta, la descripción, el lema, el estado («Disponible 24 horas · 7 días») y el logo |
| **Sobre SAMEM** | El párrafo de presentación y los tres puntos destacados (con su icono) |
| **Servicios** | Cada servicio: nombre en la lista, frase corta, título y descripción de la ficha, los puntos y la imagen. Puedes **añadir, reordenar (↑ ↓) y eliminar** |
| **Galería** | Las fotos de trabajos reales. Cada una con su texto alternativo. Añadir, reordenar y eliminar |
| **Contacto** | WhatsApp, teléfono, correo, Instagram, horario y el mensaje que le llega al cliente |

### Texto en negrita

En los textos puedes usar `**doble asterisco**` para poner una parte en negrita.
Ejemplo: `Somos una **empresa de seguridad** con cobertura nacional.`

### Imágenes

Al elegir una foto, se sube sola y aparece la vista previa. Tarda unos segundos.
Recomendaciones:

- **Logo**: cuadrado, con fondo blanco o transparente.
- **Fotos de servicios y galería**: horizontales, mínimo 800×600.
- **No subas capturas de WhatsApp ni fotos borrosas**: es lo primero que ve un cliente.

---

## 3 · Cómo publicar

Los cambios **no se publican solos**. Al terminar:

1. Pulsa **Guardar cambios** (abajo a la derecha).
2. Espera el mensaje **«Guardado ✓ publicado»**.
3. Abre la tarjeta en otra pestaña y recarga para comprobarlo.

Mientras haya cambios sin guardar verás el aviso *«Cambios sin guardar»*. Si cierras la página
sin guardar, se pierden.

### Descargar copia

El botón **Descargar copia** guarda un archivo con todo tu contenido. Úsalo antes de hacer
cambios grandes: es tu respaldo.

---

## 4 · Tres cosas importantes

1. **El WhatsApp y el teléfono son distintos ahora.** El botón de WhatsApp usa un número y el
   de llamada otro (terminan en 8034 y en 8024). Si es un error, corrígelo en la pestaña
   Contacto: el panel te avisa cuando son diferentes.
2. **Los números van sin espacios ni signos.** Ejemplo: `573225288034`. Si escribes
   `+57 322 528 8034`, el panel lo limpia al guardar, pero es mejor escribirlo bien.
3. **Una foto pesada hace lenta la tarjeta.** Si una imagen pasa de 1 MB, conviene reducirla
   antes de subirla.

---

## 5 · Si algo no funciona

| Qué ves | Qué hacer |
|---|---|
| «Correo o contraseña incorrectos» | Revisa mayúsculas. Si sigue, escríbenos |
| «Sin conexión: no se puede publicar» | Revisa tu internet y recarga. Puedes seguir editando, pero no guardará hasta que vuelva |
| «Error al subir: …» | La imagen puede ser demasiado grande o de un formato raro. Prueba con un JPG |
| Guardé y no veo el cambio | Recarga la tarjeta. Si sigue igual, espera un minuto: el cambio se propaga |

---

## Nota técnica (para KONFÍO ZINC)

- El contenido vive en Firebase RTDB, nodo **`/samem/contenido`**, dentro del proyecto
  compartido `el-titi-menu`.
- La tarjeta lee ese nodo por la **API REST** (sin SDK, para no cargar ~100 KB), con
  `data/contenido.json` como respaldo local y `localStorage` como caché.
- Las imágenes van a **Cloudinary** (preset `menu-digital`), nunca a Firebase Storage.
- Permisos de escritura: `database.rules.json` → solo los correos listados ahí y en
  `admin-config.js` (`adminEmails`). **Los dos sitios deben coincidir.**
- La tarjeta nunca queda en blanco: si falla la red, el JSON local o el contenido embebido en
  `app.js` la mantienen visible.
