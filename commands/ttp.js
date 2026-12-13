// .ttp texto → sticker solo de texto  ·  .attp texto → con colores que cambian
const { textSticker } = require('../lib/converter');
const { sendStaticSticker } = require('../lib/stickers');

module.exports = {
  name: 'ttp',
  aliases: ['attp', 'texto', 'text'],
  category: 'sticker',
  heavy: true,
  i18n: {
    es: {
      summary: 'Sticker de puro texto (con *.attp* cambia de colores 🌈)',
      help: '*.ttp* — Sticker de texto ✍️\n\n• *.ttp Hola a todos* → texto blanco\n• *.attp Hola a todos* → texto que cambia de colores 🌈\n\nMáx 80 letras.',
      none: '✍️ Escribe el texto. Ej: *.ttp Buenos días* o *.attp Feliz cumple*',
    },
    en: {
      summary: 'Text-only sticker (*.attp* cycles colors 🌈)',
      help: '*.ttp* — Text sticker ✍️\n\n• *.ttp Hi everyone* → white text\n• *.attp Hi everyone* → color-changing text 🌈\n\nMax 80 characters.',
      none: '✍️ Write the text. e.g. *.ttp Good morning* or *.attp Happy birthday*',
    },
  },
  async run(ctx) {
    const text = ctx.args.trim().slice(0, 80);
    if (!text) return ctx.reply(ctx.t('none'));
    const animated = /^\.attp\b/i.test(ctx.text);
    const webp = await ctx.tracked(() => textSticker(text, { animated }));
    await sendStaticSticker(ctx, webp, text);
  },
};
