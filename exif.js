// Metadatos del sticker (nombre del paquete y autor) dentro del .webp
// WhatsApp los lee de un bloque EXIF con un JSON. Se ven al tocar el sticker.
const crypto = require('crypto');

function buildExif({ name, publisher, emojis = [] }) {
  const json = Buffer.from(
    JSON.stringify({
      'sticker-pack-id': `akx-${crypto.randomBytes(8).toString('hex')}`,
      'sticker-pack-name': name,
      'sticker-pack-publisher': publisher,
      emojis,
    }),
    'utf8'
  );
  // Cabecera TIFF mínima con un tag propio (0x5741) que apunta al JSON
  const head = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x16, 0x00, 0x00, 0x00,
  ]);
  head.writeUInt32LE(json.length, 14);
  return Buffer.concat([head, json]);
}

function chunk(fourcc, data) {
  const h = Buffer.alloc(8);
  h.write(fourcc, 0, 'ascii');
  h.writeUInt32LE(data.length, 4);
  const pad = data.length % 2 ? Buffer.from([0]) : Buffer.alloc(0);
  return Buffer.concat([h, data, pad]);
}

/**
 * Devuelve el webp con nombre y autor. Si algo sale mal, devuelve el original.
 */
function addStickerMetadata(webp, meta) {
  try {
    if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') return webp;

    const chunks = [];
    let pos = 12;
    while (pos + 8 <= webp.length) {
      const fourcc = webp.toString('ascii', pos, pos + 4);
      const size = webp.readUInt32LE(pos + 4);
      const data = webp.subarray(pos + 8, pos + 8 + size);
      if (fourcc !== 'EXIF') chunks.push({ fourcc, data: Buffer.from(data) });
      pos += 8 + size + (size % 2);
    }

    const vp8x = chunks.find((c) => c.fourcc === 'VP8X');
    if (!vp8x) return webp; // los stickers animados siempre lo traen
    vp8x.data[0] |= 0x08; // marca "tiene EXIF"

    const body = Buffer.concat([
      Buffer.from('WEBP', 'ascii'),
      ...chunks.map((c) => chunk(c.fourcc, c.data)),
      chunk('EXIF', buildExif(meta)),
    ]);
    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0, 'ascii');
    riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
  } catch {
    return webp;
  }
}

module.exports = { addStickerMetadata };
