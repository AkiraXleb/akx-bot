// Todo lo de stickers que comparten los comandos (.s, .tt s, ...)
const { convert, imageToStaticWebp } = require('./converter');
const { addStickerMetadata } = require('./exif');

// "hd 3-8 Gato bailando" -> { mode, start, duration, hd, name }
// Las opciones van primero; desde la primera palabra que no es opción, todo es el nombre.
function parseArgs(args) {
  const parts = (args || '').trim().split(/\s+/).filter(Boolean);
  const opts = { mode: 'crop', start: 0, duration: 5, name: '', px: 0.5, py: 0.5 };
  let i = 0;
  for (; i < parts.length; i++) {
    const p = parts[i].toLowerCase();
    if (p === 'fit' || p === 'entero') opts.mode = 'fit';
    else if (p === 'crop') opts.mode = 'crop';
    // qué parte del video se queda cuando lo recorta a cuadrado
    else if (['izq', 'izquierda', 'left'].includes(p)) opts.px = 0;
    else if (['der', 'derecha', 'right'].includes(p)) opts.px = 1;
    else if (['arriba', 'top', 'up'].includes(p)) opts.py = 0;
    else if (['abajo', 'bottom', 'down'].includes(p)) opts.py = 1;
    else if (['centro', 'center', 'medio'].includes(p)) { opts.px = 0.5; opts.py = 0.5; }
    else if (/^x(\d{1,3})$/.test(p)) opts.px = Math.min(parseInt(p.slice(1), 10), 100) / 100; // x30 = 30% desde la izquierda
    else if (/^y(\d{1,3})$/.test(p)) opts.py = Math.min(parseInt(p.slice(1), 10), 100) / 100; // y70 = 70% desde arriba
    else if (p === 'mudo' || p === 'mute') opts.mute = true;
    // efectos
    else if (['rapido', 'rápido', 'fast'].includes(p)) opts.speed = 2;
    else if (['lento', 'slow'].includes(p)) opts.speed = 0.5;
    else if (/^(0?\.5|1\.5|2)x$/.test(p)) opts.speed = parseFloat(p);
    else if (['reversa', 'reverse', 'alreves', 'alrevés'].includes(p)) opts.reverse = true;
    else if (['boomerang', 'bumeran', 'loop'].includes(p)) opts.boomerang = true;
    else if (['byn', 'bw', 'gris', 'gray', 'grey'].includes(p)) opts.gray = true;
    else if (['circulo', 'círculo', 'circle', 'redondo', 'round'].includes(p)) opts.circle = true;
    else if (p === 'mp4') opts.wantMp4 = true;
    else if (p === 'hd') opts.hd = true;
    else if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(p)) {
      const [a, b] = p.split('-').map(Number);
      opts.start = a;
      opts.duration = Math.min(Math.max(b - a, 1), 10);
    } else if (/^\d+(\.\d+)?$/.test(p)) {
      opts.start = Number(p);
    } else break;
  }
  opts.name = parts.slice(i).join(' ').slice(0, 60);
  return opts;
}

// Sticker con sonido: un stickerMessage normal con el audio (Ogg/Opus) dentro, en su campo audioMessage
async function sendSoundSticker(ctx, webp, ogg, seconds) {
  const { sock, jid, msg, baileys } = ctx;
  const upload = { upload: sock.waUploadToServer, logger: ctx.logger };
  const { stickerMessage } = await baileys.prepareWAMessageMedia({ sticker: webp, isAnimated: true }, upload);
  const { audioMessage } = await baileys.prepareWAMessageMedia(
    { audio: ogg, mimetype: 'audio/ogg; codecs=opus', seconds: Math.ceil(seconds), ptt: false },
    upload
  );
  stickerMessage.audioMessage = audioMessage;

  const m = baileys.generateWAMessageFromContent(jid, { stickerMessage }, { userJid: sock.user.id, quoted: msg });
  await sock.relayMessage(jid, m.message, { messageId: m.key.id });
}

// Convierte un video (buffer) en sticker y lo envía según las opciones
async function makeSticker(ctx, buffer, opts) {
  return ctx.tracked(async () => {
    const result = await convert(buffer, opts);
    const { ogg, mp4, seconds } = result;
    const webp = addStickerMetadata(result.webp, {
      name: opts.name || ctx.config.DEFAULT_STICKER_NAME,
      publisher: ctx.config.STICKER_AUTHOR,
    });

    if (ogg && !opts.mute) {
      await sendSoundSticker(ctx, webp, ogg, seconds);
    } else {
      await ctx.send({ sticker: webp });
      if (!ogg && !opts.mute) await ctx.reply(ctx.t('sticker.noaudio'));
    }

    ctx.stats?.inc(ctx.jid, 'stickers');
    if (mp4) await ctx.send({ document: mp4, mimetype: 'video/mp4', fileName: 'sticker_con_sonido.mp4' });
  });
}

// Foto -> sticker normal (estático)
async function makeImageSticker(ctx, buffer, opts) {
  return ctx.tracked(async () => {
    const raw = await imageToStaticWebp(buffer, opts); // todas las opciones: recorte, byn, círculo, texto del meme
    const webp = addStickerMetadata(raw, { name: opts.name || ctx.config.DEFAULT_STICKER_NAME, publisher: ctx.config.STICKER_AUTHOR });
    await ctx.send({ sticker: webp });
    ctx.stats?.inc(ctx.jid, 'stickers');
  });
}

// Manda un sticker ya hecho (webp) con el nombre y autor del bot
async function sendStaticSticker(ctx, raw, name) {
  const webp = addStickerMetadata(raw, { name: name || ctx.config.DEFAULT_STICKER_NAME, publisher: ctx.config.STICKER_AUTHOR });
  await ctx.send({ sticker: webp });
  ctx.stats?.inc(ctx.jid, 'stickers');
}

module.exports = { parseArgs, makeSticker, makeImageSticker, sendStaticSticker, sendSoundSticker };
