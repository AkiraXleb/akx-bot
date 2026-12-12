// .qr <texto o link> → código QR
const QRCode = require('qrcode');
const { quotedText } = require('../core/messages');

module.exports = {
  name: 'qr',
  category: 'other',
  i18n: {
    es: {
      summary: 'Crea un código QR de un texto o link',
      example: '.qr https://github.com',
      help: '*.qr* — Código QR 🔳\n• *.qr <texto o link>* → te mando el QR\n• o responde a un mensaje con *.qr*',
      none: '↩️ Escribe el texto o link: *.qr https://github.com*',
      long: '⚠️ Ese texto es muy largo para un QR (máx 1000 caracteres).',
    },
    en: {
      summary: 'Make a QR code from a text or link',
      example: '.qr https://github.com',
      help: '*.qr* — QR code 🔳\n• *.qr <text or link>* → I send you the QR\n• or reply to a message with *.qr*',
      none: '↩️ Write the text or link: *.qr https://github.com*',
      long: '⚠️ That text is too long for a QR (max 1000 characters).',
    },
  },
  async run(ctx) {
    const text = ctx.args || quotedText(ctx.m);
    if (!text) return ctx.reply(ctx.t('none'));
    if (text.length > 1000) return ctx.reply(ctx.t('long'));
    const png = await QRCode.toBuffer(text, { width: 512, margin: 2 });
    await ctx.send({ image: png, mimetype: 'image/png', caption: text.length <= 200 ? text : undefined });
  },
};
