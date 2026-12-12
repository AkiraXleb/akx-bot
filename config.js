// Ajustes del bot. Cámbialos aquí.
module.exports = {
  DEFAULT_LANG: process.env.AKX_LANG || 'es', // idioma inicial de los chats: 'es' o 'en' (cada chat lo cambia con .lang)
  BOT_NAME: 'AKX Bot',
  STICKER_AUTHOR: 'AKX & CLD',        // autor que aparece en todos los stickers
  DEFAULT_STICKER_NAME: 'AKX Bot',    // nombre del sticker si no escribes uno
  MAX_VIDEO_BYTES: 50 * 1024 * 1024,  // tamaño máximo de video que acepta para stickers
  MAX_DOWNLOAD_BYTES: 50 * 1024 * 1024, // tamaño máximo de lo que descarga (.tt .yt .ig .x)
  MAX_DOWNLOAD_MINUTES: 20,
  RATE_LIMIT_PER_MIN: 8,              // trabajos pesados (stickers, descargas...) por chat y por minuto
  // Quién puede usar ".akx on": lista de números en la variable de entorno AKX_ALLOWED (ej: 56912345678,5491122334455).
  // Vacía = cualquiera. Va en el entorno, NO en el código, para no publicar números en el repo.
  ALLOWED_NUMBERS: (process.env.AKX_ALLOWED || '').split(',').map((n) => n.replace(/\D/g, '')).filter(Boolean),           // duración máxima de lo que descarga
};
