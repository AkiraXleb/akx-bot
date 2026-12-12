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

module.exports = { unwrap, getText, quotedText };
