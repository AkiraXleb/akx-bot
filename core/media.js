const { unwrap } = require('./messages');

function tooBig(limit) {
  return Object.assign(new Error('Archivo multimedia demasiado grande'), {
    i18n: 'err.MEDIA_BIG', vars: { mb: Math.round(limit / 1048576) },
  });
}

// Comprueba el tamaño anunciado y también los bytes realmente descargados.
async function downloadLimited(baileys, target, context, { limit, timeoutMs }) {
  const message = unwrap(target.message);
  const types = ['videoMessage', 'imageMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];
  const media = types.map((type) => message?.[type]).find(Boolean);
  if (Number(media?.fileLength || 0) > limit) throw tooBig(limit);

  const controller = new AbortController();
  const timeout = Object.assign(new Error('Descarga multimedia agotada'), { i18n: 'err.MEDIA_TIMEOUT' });
  let stream;
  let timer;
  let expired = false;
  const download = async () => {
    stream = await baileys.downloadMediaMessage(target, 'stream', { options: { signal: controller.signal } }, context);
    if (expired) {
      stream?.destroy?.();
      throw timeout;
    }
    // Compatibilidad con las implementaciones que devuelven un buffer.
    if (Buffer.isBuffer(stream)) {
      if (stream.length > limit) throw tooBig(limit);
      return stream;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > limit) throw tooBig(limit);
      chunks.push(chunk);
    }
    return Buffer.concat(chunks, size);
  };
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      expired = true;
      controller.abort();
      stream?.destroy?.();
      reject(timeout);
    }, timeoutMs);
  });
  try {
    return await Promise.race([download(), deadline]);
  } finally {
    clearTimeout(timer);
    controller.abort();
    stream?.destroy?.();
  }
}

module.exports = { downloadLimited };
