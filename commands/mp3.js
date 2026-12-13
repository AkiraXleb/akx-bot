// .mp3 → saca el audio de un video, una nota de voz o un sticker con sonido
const { findMedia } = require('../core/messages');
const { toMp3 } = require('../lib/converter');

module.exports = {
  name: 'mp3',
  aliases: ['audio'],
  category: 'audio',
  heavy: true,
  files: true, // acepta "doc" para recibir el resultado como documento
  i18n: {
    es: {
      summary: 'Saca el audio de un video, nota de voz o sticker con sonido',
      example: 'responde a un video con .mp3',
      help: '*.mp3* — Extraer audio 🎧\nResponde con *.mp3* a:\n• un video\n• una nota de voz o audio (lo paso a MP3)\n• un sticker con sonido 🔊 (te mando su audio)\n\n💡 Para el audio de un link: *.yt mp3 <link>*\n📄 Escribe *doc* al final para recibirlo como documento. Ej: *.mp3 doc*',
      none: '↩️ Responde a un *video*, *audio* o *sticker con sonido* con *.mp3*.',
      noaudio: '⚠️ No encontré audio ahí.',
    },
    en: {
      summary: 'Extract the audio from a video, voice note or sound sticker',
      example: 'reply to a video with .mp3',
      help: '*.mp3* — Extract audio 🎧\nReply with *.mp3* to:\n• a video\n• a voice note or audio (I convert it to MP3)\n• a sound sticker 🔊 (I send you its audio)\n\n💡 For the audio of a link: *.yt mp3 <link>*\n📄 Add *doc* at the end to get it as a document. e.g. *.mp3 doc*',
      none: '↩️ Reply to a *video*, *audio* or *sound sticker* with *.mp3*.',
      noaudio: '⚠️ I couldn\'t find any audio there.',
    },
  },
  async run(ctx) {
    const found = findMedia(ctx.msg, ctx.m, ctx.jid, ['videoMessage', 'audioMessage', 'stickerMessage']);
    if (!found) return ctx.reply(ctx.t('none'));
    let target = found.target;
    if (found.type === 'stickerMessage') {
      if (!found.node.audioMessage) return ctx.reply(ctx.t('noaudio'));
      target = { key: found.target.key, message: { audioMessage: found.node.audioMessage } }; // el audio va dentro del sticker
    }
    await ctx.react('⏳');
    const buffer = await ctx.download(target);
    const mp3 = await ctx.tracked(() => toMp3(buffer));
    if (!mp3) {
      await ctx.react('❌');
      return ctx.reply(ctx.t('noaudio'));
    }
    await ctx.send({ audio: mp3, mimetype: 'audio/mpeg' });
    await ctx.react('✅');
  },
};
