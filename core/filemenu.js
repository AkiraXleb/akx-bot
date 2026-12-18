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

const TTL_MS = 10 * 60 * 1000; // cada menú sirve durante 10 minutos
const PER_CHAT = 10;            // menús abiertos que se recuerdan por chat (los más nuevos)
// jid -> [{ msg (el archivo), menuId (id del mensaje del menú), options, at }], el más nuevo al final
const pending = new Map();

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

const alive = (list, now) => (list || []).filter((e) => now - e.at <= TTL_MS);

// Guarda el menú de un archivo. Devuelve la entrada para anotarle luego el id del menú (entry.menuId).
function remember(jid, msg, options, now = Date.now()) {
  // limpieza de chats con menús vencidos para que el mapa no crezca sin límite
  if (pending.size > 200) for (const [k, v] of pending) if (!alive(v, now).length) pending.delete(k);
  const entry = { msg, menuId: null, options, at: now };
  const list = alive(pending.get(jid), now).filter((e) => e.msg.key.id !== msg.key.id);
  list.push(entry);
  pending.delete(jid);
  pending.set(jid, list.slice(-PER_CHAT));
  if (pending.size > 500) pending.delete(pending.keys().next().value);
  return entry;
}

// El menú vigente al que se refiere un mensaje: el que cita (por el menú o por el archivo) o, sin cita, el último.
// Lo usan los números y también los pedidos con palabras ("hazlo redondo") para saber sobre qué archivo trabajar.
function entry(jid, quotedId = null, now = Date.now()) {
  const list = alive(pending.get(jid), now);
  if (list.length) pending.set(jid, list); else pending.delete(jid);
  if (!quotedId) return list.at(-1) || null;
  return list.find((e) => e.menuId === quotedId || e.msg.key.id === quotedId) || null;
}

// "2", " 2 ", "2️⃣" → 2 ; cualquier otra cosa → null
function parseChoice(text) {
  const x = String(text || '').replace(/️|⃣/g, '').trim();
  return /^\d{1,2}$/.test(x) ? parseInt(x, 10) : null;
}

// Si el texto elige una opción de un menú vigente, devuelve { msg, command }; si no, null.
// quotedId: el mensaje que cita la respuesta (el menú o el archivo). Si cita uno, se usa ESE menú;
// si cita algo que no es un menú vigente, no se elige nada. Solo sin cita se usa el último menú abierto.
function pick(jid, text, quotedId = null, now = Date.now()) {
  const n = parseChoice(text);
  if (n === null) return null;
  const p = entry(jid, quotedId, now);
  const opt = p && p.options[n - 1];
  if (!opt) return null;
  return { msg: p.msg, command: `.${opt[0]}` };
}

const forget = (jid) => pending.delete(jid);
const reset = () => pending.clear(); // para las pruebas

module.exports = { mediaOf, optionsFor, render, remember, pick, entry, parseChoice, forget, reset, TTL_MS };
