// Ajustes del bot. Cámbialos aquí.
//
// Tus datos privados (números permitidos) NO van aquí: van en config.local.json, que nunca se sube a GitHub.
// Ejemplo:  { "allowed": ["56911111111"] }   (también sirve la variable AKX_ALLOWED)
let local = {};
try { local = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'config.local.json'), 'utf8')); } catch {}
const numbers = (...lists) => lists.flat().flatMap((x) => String(x || '').split(',')).map((n) => n.replace(/\D/g, '')).filter(Boolean);

module.exports = {
  // Quién puede usar ".akx on" en chats privados. Vacío = cualquiera.
  ALLOWED_NUMBERS: numbers(process.env.AKX_ALLOWED, local.allowed),
  DEFAULT_LANG: process.env.AKX_LANG || 'es', // idioma inicial de los chats: 'es' o 'en' (cada chat lo cambia con .lang)
  BOT_NAME: 'AKX Bot',
  STICKER_AUTHOR: 'AKX & CLD',        // autor que aparece en todos los stickers
  DEFAULT_STICKER_NAME: 'AKX Bot',    // nombre del sticker si no escribes uno
  MAX_VIDEO_BYTES: 50 * 1024 * 1024,  // tamaño máximo de video que acepta para stickers
  MAX_DOWNLOAD_BYTES: 50 * 1024 * 1024, // tamaño máximo de lo que descarga (.tt .yt .ig .x)
  MAX_DOWNLOAD_MINUTES: 20,
  RATE_LIMIT_PER_MIN: 8,              // trabajos pesados (stickers, descargas...) por chat y por minuto
  MAX_PARALLEL_JOBS: Number(process.env.AKX_JOBS) || 2, // trabajos pesados a la vez (los demás esperan en fila)
  FILE_MENU: process.env.AKX_FILE_MENU !== '0', // si mandan un archivo sin comando, preguntar "¿Qué quieres hacer?"
};
