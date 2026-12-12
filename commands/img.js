// .img → responde a un sticker y te lo devuelve como foto (PNG)
const { findMedia } = require('../core/messages');
const { stickerToPng } = require('../lib/converter');

module.exports = {
  name: 'img',
  aliases: ['png', 'foto', 'photo'],
  category: 'sticker',
  heavy: true,
  i18n: {
    es: {
      summary: 'Convierte un sticker en foto (PNG)',
      example: 'responde a un sticker con .img',
      help: '*.img* — Sticker ➡️ foto 🖼️\nResponde a un sticker con *.img* y te lo mando como imagen PNG.\n_Funciona con stickers normales; los animados todavía no._',
      noSticker: '↩️ Responde a un *sticker* con *.img* para convertirlo en foto.',
      animated: '⚠️ Ese sticker es animado y por ahora solo convierto los normales.',
    },
    en: {
      summary: 'Turn a sticker into a photo (PNG)',
      example: 'reply to a sticker with .img',
      help: '*.img* — Sticker ➡️ photo 🖼️\nReply to a sticker with *.img* and I\'ll send it back as a PNG image.\n_Works with normal stickers; animated ones not yet._',
      noSticker: '↩️ Reply to a *sticker* with *.img* to turn it into a photo.',
      animated: '⚠️ That sticker is animated, and for now I only convert normal ones.',
    },
  },
  async run(ctx) {
    const found = findMedia(ctx.msg, ctx.m, ctx.jid, ['stickerMessage']);
    if (!found) return ctx.reply(ctx.t('noSticker'));
    if (found.node.isAnimated) return ctx.reply(ctx.t('animated'));
    await ctx.react('⏳');
    const buffer = await ctx.download(found.target);
    const png = await ctx.tracked(() => stickerToPng(buffer));
    await ctx.send({ image: png, mimetype: 'image/png' });
    await ctx.react('✅');
  },
};
