// Configuración del panel de administración — SAMEM
//
// Usa el proyecto Firebase COMPARTIDO de la agencia (`el-titi-menu`), con un
// namespace propio: /samem. Es el patrón oficial (ver AGENTS.md: «Firebase RTDB
// (proyecto el-titi-menu, un namespace por proyecto)»), así no hay que crear
// infraestructura ni un proyecto nuevo.
//
// La configuración web de Firebase es pública por diseño: la seguridad real la
// ponen las reglas de la base de datos (database.rules.json) y el login.
window.ADMIN_CONFIG = {
  nombre: 'SAMEM',
  ruta: 'samem/contenido',        // nodo en RTDB donde vive el contenido
  color: '#E30613',               // color de marca del cliente
  // Imágenes: van a Cloudinary, NUNCA a Firebase Storage (regla de la agencia).
  cloudinary: {
    cloudName: 'f07x0wga',
    uploadPreset: 'menu-digital',
    carpeta: 'samem'
  },
  // Correos con permiso para escribir. DEBE coincidir con database.rules.json.
  // El segundo es el del dueño; el primero se queda para soporte de la agencia.
  adminEmails: ['damoa1510@gmail.com', 'samemsoluciones@gmail.com'],
  firebase: {
    apiKey: 'AIzaSyDHWE3OJMspi_z0CKPv8mjvjI7igum98rs',
    authDomain: 'el-titi-menu.firebaseapp.com',
    databaseURL: 'https://el-titi-menu-default-rtdb.firebaseio.com',
    projectId: 'el-titi-menu',
    storageBucket: 'el-titi-menu.firebasestorage.app',
    messagingSenderId: '903648110789',
    appId: '1:903648110789:web:6ac58748862dfeb5a568ac'
  }
};
