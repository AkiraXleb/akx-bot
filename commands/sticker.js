// .s → convierte un video (con sonido) o una foto en sticker
const { findMedia } = require('../core/messages');
const { parseArgs, makeSticker, makeImageSticker } = require('../lib/stickers');

module.exports = {
  name: 's',
  category: 'sticker',
  i18n: {
    es: {
      summary: 'Convierte un video (con sonido 🔊) o una foto en sticker',
      example: '.s 0-5 Gato bailando  (junto a un video o foto)',
      help: `*.s* — Stickers con sonido 🎬➡️🏷️
Manda un video o una foto (o responde a uno) con:

• *.s* → sticker recortado al centro
• *.s fit* → video entero con bordes
• *.s 3* → empieza en el segundo 3
• *.s 3-8* → del segundo 3 al 8 (máx 10 s; por defecto 5 s)
  _Mientras más corto, más FPS_
• *.s hd* → más fluido (más pesado, puede no verse en algunos celulares)
• *.s mudo* → sticker sin sonido
• *.s mp4* → además te mando el MP4 512×512
• *.s Gato bailando* → le pone nombre al sticker
  _(las fotos dan sticker normal; *.s fit* también sirve)_
• *.s hd 0-8 Gato bailando* → todo combinado
  _El nombre va al final, después de las opciones_

Te devuelvo el sticker con sonido 🔊 (toca el sticker para escucharlo).
💡 También sirve con links: *.tt <link> s*, *.yt <link> s*, *.ig <link> s*, *.x <link> s*`,
    },
    en: {
      summary: 'Turn a video (with sound 🔊) or a photo into a sticker',
      example: '.s 0-5 Dancing cat  (with a video or photo)',
      help: `*.s* — Sound stickers 🎬➡️🏷️
Send a video or a photo (or reply to one) with:

• *.s* → sticker cropped to the center
• *.s fit* → whole video with borders
• *.s 3* → starts at second 3
• *.s 3-8* → from second 3 to 8 (max 10 s; default 5 s)
  _The shorter it is, the higher the FPS_
• *.s hd* → smoother (heavier, may not play on some phones)
• *.s mute* → sticker without sound
• *.s mp4* → also sends you the 512×512 MP4
• *.s Dancing cat* → names the sticker
  _(photos give a normal sticker; *.s fit* works too)_
• *.s hd 0-8 Dancing cat* → everything combined
  _The name goes last, after the options_

I send back the sticker with sound 🔊 (tap the sticker to hear it).
💡 It also works with links: *.tt <link> s*, *.yt <link> s*, *.ig <link> s*, *.x <link> s*`,
    },
  },

  heavy: true,

  async run(ctx) {
    const { m, jid, msg, config } = ctx;

    // ¿Viene un video o una imagen, en este mensaje o en el que respondes?
    const found = findMedia(msg, m, jid, ['videoMessage', 'imageMessage']);
    if (!found) return ctx.reply(ctx.t('help'));

    if (Number(found.node.fileLength || 0) > config.MAX_VIDEO_BYTES) return ctx.reply(ctx.t('sticker.big'));

    await ctx.react('⏳');
    const buffer = await ctx.download(found.target);
    if (found.type === 'imageMessage') {
      await makeImageSticker(ctx, buffer, parseArgs(ctx.args));
    } else {
      await makeSticker(ctx, buffer, parseArgs(ctx.args));
    }
    await ctx.react('✅');
  },
};
