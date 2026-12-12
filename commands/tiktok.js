// .tt <link> → descarga un video de TikTok (o lo convierte en sticker con ".tt <link> s")
const { quotedText } = require('../core/messages');
const { downloadTikTok, extractUrl } = require('../lib/tiktok-dl');
const { parseArgs, makeSticker } = require('../lib/stickers');

module.exports = {
  name: 'tt',
  summary: '*.tt <link>* → descarga un video de TikTok (o *.tt <link> s* → sticker) 🎵',
  help: `*.tt* — TikTok 🎵
• *.tt <link>* → te mando el video
• *.tt <link> s* → lo convierto en sticker con sonido
  _(acepta las mismas opciones que .s: .tt <link> s hd 0-8 Nombre)_

También puedes responder a un mensaje que tenga el link escribiendo solo *.tt* o *.tt s*.
Solo acepta links de tiktok.com.`,

  async run(ctx) {
    const { m, msg, text } = ctx;
    const inQuoted = !extractUrl(text);
    const source = inQuoted ? quotedText(m) : text;
    const url = extractUrl(source);
    if (!url) return ctx.reply(this.help);

    await ctx.react('⏳');
    try {
      const buffer = await ctx.tracked(() => downloadTikTok(url));
      // Lo que va después del link (o, si el link venía citado, lo que escribiste tras ".tt"): "s [opciones] [nombre]"
      const rest = (inQuoted ? ctx.args : text.slice(text.indexOf(url) + url.length)).trim();
      const [first, ...others] = rest.split(/\s+/).filter(Boolean);
      if (first && ['s', 'sticker'].includes(first.toLowerCase())) {
        await makeSticker(ctx, buffer, parseArgs(others.join(' ')));
      } else {
        await ctx.send({ video: buffer, mimetype: 'video/mp4', caption: `🎵 Descargado con ${ctx.config.BOT_NAME}` });
      }
      await ctx.react('✅');
    } catch (e) {
      console.error('TikTok:', e.message);
      await ctx.react('❌');
      await ctx.reply(e.friendly || '⚠️ No pude descargar ese video.');
    }
  },
};
