// .meme texto arriba | texto abajo → sticker con texto (de una foto o video)
const { findMedia } = require('../core/messages');
const { parseArgs, makeSticker, makeImageSticker } = require('../lib/stickers');

module.exports = {
  name: 'meme',
  category: 'sticker',
  heavy: true,
  i18n: {
    es: {
      summary: 'Sticker con texto arriba y abajo, como un meme 😂',
      help: `*.meme* — Sticker con texto 😂

*¿Cómo se usa?*
1️⃣ Manda una *foto* o un *video* (o responde a uno).
2️⃣ En el comentario escribe *.meme* y tu texto.
   • Una raya *|* separa el texto de *arriba* y el de *abajo*.

*Ejemplos:*
• *.meme Yo un lunes* → texto abajo
• *.meme Cuando el profe | dice que no hay prueba* → arriba y abajo
• *.meme | Solo abajo*

💡 Los videos quedan como sticker con sonido 🔊`,
      none: '↩️ Manda una *foto o video* con el comentario *.meme tu texto* (o responde a uno). Ej: *.meme Yo un lunes*',
      notext: '✍️ Falta el texto. Ej: *.meme Cuando el profe | dice que no hay prueba*',
    },
    en: {
      summary: 'Sticker with top and bottom text, like a meme 😂',
      help: `*.meme* — Sticker with text 😂

*How do I use it?*
1️⃣ Send a *photo* or *video* (or reply to one).
2️⃣ In the caption type *.meme* and your text.
   • A bar *|* splits the *top* and *bottom* text.

*Examples:*
• *.meme Me on Monday* → bottom text
• *.meme When the teacher | says there's no test* → top and bottom
• *.meme | Only bottom*

💡 Videos become stickers with sound 🔊`,
      none: '↩️ Send a *photo or video* with the caption *.meme your text* (or reply to one). e.g. *.meme Me on Monday*',
      notext: '✍️ The text is missing. e.g. *.meme When the teacher | says there\'s no test*',
    },
  },
  async run(ctx) {
    const found = findMedia(ctx.msg, ctx.m, ctx.jid, ['videoMessage', 'imageMessage']);
    if (!found) return ctx.reply(ctx.t('none'));
    if (!ctx.args.trim()) return ctx.reply(ctx.t('notext'));
    let top = '', bottom = '';
    if (ctx.args.includes('|')) [top, bottom] = ctx.args.split('|').map((x) => x.trim());
    else bottom = ctx.args.trim();
    const opts = { ...parseArgs(''), top: top.slice(0, 80), bottom: bottom.slice(0, 80), name: (top + ' ' + bottom).trim().slice(0, 60) };
    await ctx.react('⏳');
    const buffer = await ctx.download(found.target);
    if (found.type === 'imageMessage') await makeImageSticker(ctx, buffer, opts);
    else await makeSticker(ctx, buffer, opts);
    await ctx.react('✅');
  },
};
