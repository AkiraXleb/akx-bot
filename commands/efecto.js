// .efecto ardilla (respondiendo a un audio o video) → nota de voz con efecto.  También .ardilla, .robot, etc.
const { findMedia } = require('../core/messages');
const { voiceEffect, VOICE_FX } = require('../lib/converter');

const NAMES = {
  ardilla: ['ardilla', 'chipmunk'], grave: ['grave', 'deep', 'monstruo'], robot: ['robot'], eco: ['eco', 'echo'],
  reversa: ['reversa', 'reverse', 'alreves'], rapido: ['rapido', 'fast'], lento: ['lento', 'slow'],
  radio: ['radio', 'telefono', 'phone'], estadio: ['estadio', 'stadium'],
};
const pick = (w) => Object.keys(NAMES).find((k) => NAMES[k].includes(String(w || '').toLowerCase()));
const list = Object.keys(VOICE_FX).map((k) => `*${k}*`).join(', ');

module.exports = {
  name: 'efecto',
  aliases: ['fx', 'ardilla', 'robot', 'grave', 'eco'],
  category: 'audio',
  heavy: true,
  files: true, // acepta "doc" para recibir el resultado como documento
  i18n: {
    es: {
      summary: 'Cambia la voz de un audio o video (ardilla, robot, eco...) 🎙️',
      help: `*.efecto* — Efectos de voz 🎙️

*¿Cómo se usa?*
1️⃣ Responde a una *nota de voz*, *audio* o *video*.
2️⃣ Escribe *.efecto* y el nombre del efecto.
3️⃣ Te mando una nota de voz con el efecto.

*Efectos:* ${list}

*Ejemplos:* *.efecto ardilla* · *.efecto robot* · *.efecto eco*
_Atajos: *.ardilla*, *.robot*, *.grave*, *.eco*_
📄 Escribe *doc* al final para recibirlo como archivo de audio. Ej: *.efecto robot doc*`,
      none: '↩️ Responde a una *nota de voz, audio o video* con *.efecto ardilla* (u otro efecto).',
      which: `🤔 ¿Qué efecto? Escribe por ejemplo *.efecto robot*\nEfectos: ${list}`,
      noaudio: '⚠️ Eso no tiene audio.',
    },
    en: {
      summary: 'Change the voice of an audio or video (chipmunk, robot, echo...) 🎙️',
      help: `*.efecto* — Voice effects 🎙️

*How do I use it?*
1️⃣ Reply to a *voice note*, *audio* or *video*.
2️⃣ Type *.efecto* and the effect name.
3️⃣ I send you a voice note with the effect.

*Effects:* ${list}
_(English names work too: chipmunk, deep, echo, reverse, fast, slow, phone, stadium)_

*Examples:* *.efecto chipmunk* · *.efecto robot* · *.efecto echo*
_Shortcuts: *.ardilla*, *.robot*, *.grave*, *.eco*_
📄 Add *doc* at the end to get it as an audio file. e.g. *.efecto robot doc*`,
      none: '↩️ Reply to a *voice note, audio or video* with *.efecto robot* (or another effect).',
      which: `🤔 Which effect? Type e.g. *.efecto robot*\nEffects: ${list}`,
      noaudio: '⚠️ That has no audio.',
    },
  },
  async run(ctx) {
    const used = (ctx.text.match(/^\.(\S+)/) || [])[1].toLowerCase();
    const fx = pick(used) || pick(ctx.args.split(/\s+/)[0]);
    const found = findMedia(ctx.msg, ctx.m, ctx.jid, ['audioMessage', 'videoMessage']);
    if (!found) return ctx.reply(ctx.t('none'));
    if (!fx) return ctx.reply(ctx.t('which'));
    await ctx.react('⏳');
    const buffer = await ctx.download(found.target);
    const ogg = await ctx.tracked(() => voiceEffect(buffer, fx));
    if (!ogg) { await ctx.react('❌'); return ctx.reply(ctx.t('noaudio')); }
    await ctx.send({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true });
    await ctx.react('✅');
  },
};
