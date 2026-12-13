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
      head: `*.${name}* — Descargar de ${label} ${emoji}`,
      how: `*¿Cómo se usa?*\n1️⃣ Copia el link del video (botón *Compartir → Copiar enlace*).\n2️⃣ Escribe *.${name}* y pega el link.\n   Ejemplo: *.${name} https://...*\n3️⃣ Espera unos segundos y te llega el video.`,
      more: `*Otras formas*\n• *.${name} mp3 <link>* → te mando solo el *audio* 🎧\n• *.${name} <link> doc* → te lo mando como *documento* (sin la compresión de WhatsApp) 📄`,
      quality: `• *.${name} 360 <link>* → video más liviano (también 480, 720, 1080)`,
      sticker: `• *.${name} <link> s* → lo convierto en *sticker* con sonido\n• *.${name} <link> s izq 0-8 Mi nombre* → sticker con opciones (mira *.s ayuda*)`,
      tip: `💡 *Atajo:* responde a un mensaje que tenga el link y escribe solo *.${name}* (o *.${name} mp3*).`,
      limit: `Máx ${MB()} MB y ${MIN()} min. Sirven links de TikTok, YouTube, Instagram y X.`,
    },
    en: {
      head: `*.${name}* — Download from ${label} ${emoji}`,
      how: `*How do I use it?*\n1️⃣ Copy the video link (*Share → Copy link* button).\n2️⃣ Type *.${name}* and paste the link.\n   Example: *.${name} https://...*\n3️⃣ Wait a few seconds and the video arrives.`,
      more: `*Other ways*\n• *.${name} mp3 <link>* → I send only the *audio* 🎧\n• *.${name} <link> doc* → I send it as a *document* (without WhatsApp compression) 📄`,
      quality: `• *.${name} 360 <link>* → lighter video (also 480, 720, 1080)`,
      sticker: `• *.${name} <link> s* → I turn it into a *sticker* with sound\n• *.${name} <link> s left 0-8 My name* → sticker with options (see *.s help*)`,
      tip: `💡 *Shortcut:* reply to a message that has the link and type just *.${name}* (or *.${name} mp3*).`,
      limit: `Max ${MB()} MB and ${MIN()} min. Links from TikTok, YouTube, Instagram and X work.`,
    },
  }[lang];
  return [L.head, '', L.how, '', L.more, quality && L.quality, L.sticker, notes?.[lang] ? `\n${notes[lang]}` : null, '', L.tip, L.limit].filter((x) => x !== false && x !== undefined && x !== null).join('\n');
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
    files: true, // acepta "doc" para recibir el resultado como documento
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
        if (dl.title) ctx.docName = dl.title; // si lo pidió como documento, el archivo se llama como el video
        if (o.sticker) await makeSticker(ctx, dl.buffer, parseArgs(o.stickerArgs));
        else if (dl.kind === 'audio') await ctx.send({ audio: dl.buffer, mimetype: 'audio/mpeg' });
        else await ctx.send({ video: dl.buffer, mimetype: 'video/mp4', caption });
        ctx.stats?.inc(ctx.jid, 'downloads');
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
