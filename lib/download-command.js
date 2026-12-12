// Fábrica de comandos de descarga: .tt .yt .ig .x y .dl comparten todo, solo cambian los textos.
// Todos aceptan links de cualquier plataforma compatible (si mandas un link de TikTok con .yt, funciona igual).
const { quotedText } = require('../core/messages');
const { download, platformOf, extractUrl } = require('./downloader');
const { parseArgs, makeSticker } = require('./stickers');

// "mp3 480 s hd 0-8 Nombre" → { audio, height, sticker, stickerArgs }
function parseDlArgs(rest) {
  const toks = (rest || '').split(/\s+/).filter(Boolean);
  const o = { audio: false, height: null, sticker: false, stickerArgs: '' };
  for (let i = 0; i < toks.length; i++) {
    const p = toks[i].toLowerCase();
    if (p === 'mp3' || p === 'audio') o.audio = true;
    else if (/^(144|240|360|480|720|1080|1440|2160)p?$/.test(p)) o.height = parseInt(p, 10);
    else if (p === 's' || p === 'sticker') {
      o.sticker = true;
      o.stickerArgs = toks.slice(i + 1).join(' '); // lo que sigue son las opciones de .s
      break;
    }
  }
  if (o.sticker) o.audio = false;
  return o;
}

function helpText(lang, { name, label, emoji, quality, notes }) {
  const L = {
    es: {
      head: `*.${name}* — ${label} ${emoji}`,
      video: `• *.${name} <link>* → te mando el video`,
      audio: `• *.${name} mp3 <link>* → solo el audio en MP3 🎧`,
      quality: `• *.${name} 360 <link>* → menos calidad = más liviano (360, 480, 720, 1080)`,
      sticker: `• *.${name} <link> s* → lo convierto en sticker con sonido\n  _(acepta las opciones de .s: .${name} <link> s hd 0-8 Nombre)_`,
      tip: '💡 También puedes *responder a un mensaje que tenga el link* y escribir solo el comando (ej: *.' + name + ' mp3*).',
      limit: `Límite: ${MB()} MB y ${MIN()} min. Links aceptados: TikTok, YouTube, Instagram y X.`,
    },
    en: {
      head: `*.${name}* — ${label} ${emoji}`,
      video: `• *.${name} <link>* → I send you the video`,
      audio: `• *.${name} mp3 <link>* → audio only, as MP3 🎧`,
      quality: `• *.${name} 360 <link>* → lower quality = smaller file (360, 480, 720, 1080)`,
      sticker: `• *.${name} <link> s* → I turn it into a sound sticker\n  _(takes the .s options: .${name} <link> s hd 0-8 Name)_`,
      tip: '💡 You can also *reply to a message that has the link* and type just the command (e.g. *.' + name + ' mp3*).',
      limit: `Limit: ${MB()} MB and ${MIN()} min. Accepted links: TikTok, YouTube, Instagram and X.`,
    },
  }[lang];
  return [L.head, L.video, L.audio, quality && L.quality, L.sticker, '', notes?.[lang], L.tip, L.limit].filter((x) => x !== false && x !== undefined && x !== null).join('\n');
}
const MB = () => Math.round(require('../config').MAX_DOWNLOAD_BYTES / 1048576);
const MIN = () => require('../config').MAX_DOWNLOAD_MINUTES;

/**
 * spec: { name, aliases, label, emoji, quality, summary: {es,en}, notes: {es,en} }
 */
function makeDownloadCommand(spec) {
  const mk = (lang) => ({
    summary: spec.summary[lang],
    example: spec.quality ? `.${spec.name} <link>  ·  .${spec.name} mp3 <link>` : `.${spec.name} <link>`,
    help: helpText(lang, spec),
  });
  return {
    name: spec.name,
    aliases: spec.aliases || [],
    category: 'download',
    heavy: true,
    i18n: { es: mk('es'), en: mk('en') },

    async run(ctx) {
      // El link puede venir en el mensaje o en el mensaje al que respondes
      let url = extractUrl(ctx.args);
      if (!url) url = extractUrl(quotedText(ctx.m));
      if (!url) return ctx.reply(ctx.t('help'));
      const platform = platformOf(url);
      if (!platform) return ctx.reply(ctx.t('err.BAD_LINK'));

      const o = parseDlArgs(ctx.args.replace(url, ''));
      await ctx.react('⏳');
      try {
        const dl = await ctx.tracked(() => download(url, { audio: o.audio, height: o.height }));
        const caption = dl.title ? ctx.t('dl.caption', { title: dl.title }) : ctx.t('dl.caption.plain');
        if (o.sticker) await makeSticker(ctx, dl.buffer, parseArgs(o.stickerArgs));
        else if (dl.kind === 'audio') await ctx.send({ audio: dl.buffer, mimetype: 'audio/mpeg' });
        else await ctx.send({ video: dl.buffer, mimetype: 'video/mp4', caption });
        await ctx.react('✅');
      } catch (e) {
        console.error(`${spec.name}:`, e.message);
        await ctx.react('❌');
        throw e; // el enrutador lo muestra traducido
      }
    },
  };
}

module.exports = { makeDownloadCommand, parseDlArgs };
