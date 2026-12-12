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

module.exports = { unwrap, getText, quotedText, findMedia };
