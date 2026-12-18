// Ajustes del bot. Cámbialos aquí.
//
// Tus datos privados (números permitidos) NO van aquí: van en config.local.json, que nunca se sube a GitHub.
// Ejemplo:  { "allowed": ["56911111111"] }   (también sirve la variable AKX_ALLOWED)
let local = {};
try { local = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'config.local.json'), 'utf8')); } catch {}
const numbers = (...lists) => lists.flat().flatMap((x) => String(x || '').split(',')).map((n) => n.replace(/\D/g, '')).filter(Boolean);
const positiveInt = (value, fallback, max) => {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : fallback;
};

module.exports = {
  // Quién puede usar ".akx on" en chats privados. Vacío = cualquiera.
  ALLOWED_NUMBERS: numbers(process.env.AKX_ALLOWED, local.allowed),
  DEFAULT_LANG: process.env.AKX_LANG || 'es', // idioma inicial de los chats: 'es' o 'en' (cada chat lo cambia con .lang)
  BOT_NAME: 'AKX Bot',
  STICKER_AUTHOR: 'AKX & CLD',        // autor que aparece en todos los stickers
  DEFAULT_STICKER_NAME: 'AKX Bot',    // nombre del sticker si no escribes uno
  MAX_VIDEO_BYTES: 50 * 1024 * 1024,  // tamaño máximo de cualquier archivo multimedia recibido
  MAX_DOWNLOAD_BYTES: 50 * 1024 * 1024, // tamaño máximo de lo que descarga (.tt .yt .ig .x)
  MAX_DOWNLOAD_MINUTES: 20,
  MEDIA_TIMEOUT_MS: positiveInt(process.env.AKX_MEDIA_TIMEOUT_MS, 120000, 900000),
  FFMPEG_TIMEOUT_MS: positiveInt(process.env.AKX_FFMPEG_TIMEOUT_MS, 180000, 900000),
  RATE_LIMIT_PER_MIN: 8,              // trabajos pesados (stickers, descargas...) por chat y por minuto
  MAX_PARALLEL_JOBS: positiveInt(process.env.AKX_JOBS, 2, 8),
  MAX_QUEUED_JOBS: positiveInt(process.env.AKX_QUEUE, 24, 200),
  FILE_MENU: process.env.AKX_FILE_MENU !== '0', // si mandan un archivo sin comando, preguntar "¿Qué quieres hacer?"

  // IA local con Ollama (comando .ia). APAGADA por defecto. Se activa en config.local.json:
  //   { "ai": { "enabled": true, "url": "http://localhost:11434", "model": "qwen3:4b-instruct" } }
  // (o con las variables AKX_AI=1, AKX_AI_URL, AKX_AI_MODEL)
  AI: {
    enabled: process.env.AKX_AI ? process.env.AKX_AI === '1' : Boolean(local.ai?.enabled),
    url: process.env.AKX_AI_URL || local.ai?.url || 'http://localhost:11434',
    model: process.env.AKX_AI_MODEL || local.ai?.model || 'qwen3:4b-instruct',
    timeoutMs: positiveInt(local.ai?.timeoutMs, 90000, 900000),
    history: positiveInt(local.ai?.history, 12, 100),
    perMinute: positiveInt(local.ai?.perMinute, 6, 60),
    parallel: positiveInt(process.env.AKX_AI_JOBS || local.ai?.parallel, 1, 4),
  },
};
