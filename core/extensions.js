// Extensiones privadas: la carpeta private/ (está en .gitignore, nunca se sube a GitHub).
// Sirve para tener funciones propias que no quieres publicar. Si la carpeta no existe, no pasa nada.
//
// private/index.js puede exportar:
//   onMessage({ jid, msg, senders, shared })  → se llama con cada mensaje que el bot atiende
//   isOwner(senders, fromMe)                  → true si quien escribe es el dueño
//   accepts(jid), gate(info), akx(ctx, sub)   → atender chats que no son privados (sin esto, solo privados)
// y private/commands/*.js se cargan como comandos normales.
const path = require('path');

let ext = null;
function load() {
  if (ext) return ext;
  try {
    ext = require(path.join(__dirname, '..', 'private'));
    console.log('🔒 Extensión privada cargada (carpeta private/).');
  } catch (e) {
    const missing = e.code === 'MODULE_NOT_FOUND' && String(e.message).includes(path.join(__dirname, '..', 'private'));
    if (!missing) console.error('⚠️ No pude cargar la carpeta private/:', e.message);
    ext = {};
  }
  return ext;
}

module.exports = { load };
