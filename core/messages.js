// Utilidades para leer mensajes de WhatsApp

// Saca el contenido real del mensaje (efímeros, ver una vez, etc.)
function unwrap(message) {
  let m = message;
  for (let i = 0; i < 5 && m; i++) {
    const inner =
      m.ephemeralMessage?.message ||
      m.viewOnceMessage?.message ||
      m.viewOnceMessageV2?.message ||
      m.documentWithCaptionMessage?.message;
    if (!inner) break;
    m = inner;
  }
  return m;
}

function getText(m) {
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.videoMessage?.caption ||
    m?.imageMessage?.caption ||
    ''
  ).trim();
}

// Texto del mensaje al que se está respondiendo (si hay)
function quotedText(m) {
  const q = unwrap(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  return q?.conversation || q?.extendedTextMessage?.text || '';
}

// Busca un medio (video, imagen, sticker, audio) en el mensaje o en el mensaje al que respondes.
// types: ['videoMessage', 'imageMessage', ...]. Devuelve { target, type, node } o null.
function findMedia(msg, m, jid, types) {
  for (const type of types) {
    if (m?.[type]) return { target: msg, type, node: m[type] };
  }
  const info = m?.extendedTextMessage?.contextInfo
    || m?.videoMessage?.contextInfo || m?.imageMessage?.contextInfo;
  const quoted = unwrap(info?.quotedMessage);
  if (quoted) {
    for (const type of types) {
      if (quoted[type]) {
        return { target: { key: { remoteJid: jid, id: info.stanzaId, participant: info.participant }, message: quoted }, type, node: quoted[type] };
      }
    }
  }
  return null;
}

// "doc" (o "documento"/"document") como primera o última palabra → el resultado va como documento.
// Solo primera o última para no comerse una palabra del medio (".s Mi doc favorito" sigue siendo un nombre).
const DOC_WORDS = ['doc', 'documento', 'document'];
function docFlag(args) {
  const parts = String(args || '').trim().split(/\s+/).filter(Boolean);
  const is = (w) => w !== undefined && DOC_WORDS.includes(w.toLowerCase());
  if (is(parts[0])) return { args: parts.slice(1).join(' '), doc: true };
  if (parts.length > 1 && is(parts.at(-1))) return { args: parts.slice(0, -1).join(' '), doc: true };
  return { args: String(args || ''), doc: false };
}

// Nombre de archivo seguro: sin caracteres que Windows/Android no aceptan
function safeName(s) {
  return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'archivo';
}

// Convierte un video/foto/audio de Baileys en documento (llega sin comprimir y con su nombre).
// Lo demás (texto, stickers, encuestas...) no cambia.
function asDocument(content, base) {
  const name = safeName(base);
  if (content.video) {
    return { document: content.video, mimetype: content.mimetype || 'video/mp4', fileName: `${name}.mp4`, caption: content.caption };
  }
  if (content.image) {
    const mimetype = content.mimetype || 'image/jpeg';
    return { document: content.image, mimetype, fileName: `${name}.${mimetype === 'image/png' ? 'png' : 'jpg'}`, caption: content.caption };
  }
  if (content.audio) {
    const ogg = /ogg|opus/.test(String(content.mimetype || ''));
    return { document: content.audio, mimetype: ogg ? 'audio/ogg' : 'audio/mpeg', fileName: `${name}.${ogg ? 'ogg' : 'mp3'}` };
  }
  return content;
}

module.exports = { unwrap, getText, quotedText, findMedia, docFlag, asDocument, safeName };
