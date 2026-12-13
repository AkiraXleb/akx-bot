// Menú según el archivo recibido: mandas un video/foto/audio/sticker SIN comando y el bot pregunta
// "¿Qué quieres hacer? 1. Sticker 2. Audio…". Respondes con el número y se ejecuta ese comando sobre el archivo.
//
// Cada opción es [comando con sus argumentos, clave del texto en core/locales.js].
// Solo se ofrecen las opciones cuyo comando existe (así una instalación sin .efecto no lo muestra).
const OPTIONS = {
  videoMessage: () => [
    ['s', 'fm.sticker.video'],
    ['s circulo', 'fm.circle'],
    ['s boomerang', 'fm.boomerang'],
    ['mp3', 'fm.mp3'],
    ['efecto ardilla', 'fm.chipmunk'],
  ],
  imageMessage: () => [
    ['s', 'fm.sticker.photo'],
    ['s circulo', 'fm.circle'],
    ['s byn', 'fm.bw'],
  ],
  audioMessage: () => [
    ['mp3', 'fm.mp3.audio'],
    ['efecto ardilla', 'fm.chipmunk'],
    ['efecto robot', 'fm.robot'],
    ['efecto grave', 'fm.deep'],
    ['efecto eco', 'fm.echo'],
  ],
  stickerMessage: (node) => [
    !node.isAnimated && ['img', 'fm.img'],
    node.audioMessage && ['mp3', 'fm.mp3.sticker'],
  ].filter(Boolean),
};
// Pista extra al final del menú (comandos que necesitan que escribas algo)
const HINTS = { videoMessage: 'fm.hint.meme', imageMessage: 'fm.hint.meme' };

const TTL_MS = 10 * 60 * 1000; // el menú sirve durante 10 minutos (o hasta que mandes otro archivo)
const pending = new Map(); // jid -> { msg, options, at }

// ¿Qué archivo trae el mensaje? → { type, node } o null
function mediaOf(m) {
  for (const type of Object.keys(OPTIONS)) if (m?.[type]) return { type, node: m[type] };
  return null;
}

// Opciones para ese archivo (solo las de comandos que existen)
function optionsFor(type, node, commandsMap) {
  return OPTIONS[type](node).filter(([cmd]) => commandsMap.has(cmd.split(' ')[0]));
}

// Texto del menú, en el idioma del chat
function render(t, type, options) {
  const nums = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
  const lines = options.map(([cmd, key], i) => `${nums[i] || `${i + 1}.`} ${t(key)}  _(.${cmd})_`);
  return [t('fm.title'), '', ...lines, '', t('fm.reply'), HINTS[type] ? t(HINTS[type]) : null].filter((x) => x !== null).join('\n');
}

function remember(jid, msg, options, now = Date.now()) {
  // limpieza de menús viejos para que el mapa no crezca sin límite
  if (pending.size > 200) for (const [k, v] of pending) if (now - v.at > TTL_MS) pending.delete(k);
  pending.set(jid, { msg, options, at: now });
}

// "2", " 2 ", "2️⃣" → 2 ; cualquier otra cosa → null
function parseChoice(text) {
  const x = String(text || '').replace(/️|⃣/g, '').trim();
  return /^\d{1,2}$/.test(x) ? parseInt(x, 10) : null;
}

// Si el texto elige una opción de un menú vigente, devuelve { msg, command }; si no, null
function pick(jid, text, now = Date.now()) {
  const n = parseChoice(text);
  if (n === null) return null;
  const p = pending.get(jid);
  if (!p) return null;
  if (now - p.at > TTL_MS) { pending.delete(jid); return null; }
  const opt = p.options[n - 1];
  if (!opt) return null;
  return { msg: p.msg, command: `.${opt[0]}` };
}

const forget = (jid) => pending.delete(jid);
const reset = () => pending.clear(); // para las pruebas

module.exports = { mediaOf, optionsFor, render, remember, pick, parseChoice, forget, reset, TTL_MS };
