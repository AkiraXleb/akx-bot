// .akx on / .akx off → enciende o apaga el bot en este chat
module.exports = {
  name: 'akx',
  always: true, // tiene que funcionar aunque el bot esté apagado en este chat
  category: 'bot',
  i18n: {
    es: {
      summary: 'Enciende o apaga el bot en este chat',
      example: '.akx on  ·  .akx off',
    },
    en: {
      summary: 'Turn the bot on or off in this chat',
      example: '.akx on  ·  .akx off',
    },
  },
  async run(ctx) {
    const sub = ctx.args.toLowerCase();
    // Chats aceptados por una extensión privada: ella maneja .akx
    if (ctx.shared && ctx.ext?.akx) return ctx.ext.akx(ctx, sub);
    if (sub === 'on') {
      // Si se definieron números permitidos, solo esos (y el dueño) pueden activarlo
      const allowed = ctx.config.ALLOWED_NUMBERS;
      if (allowed.length && !ctx.isOwner && !ctx.senders.some((j) => allowed.includes(String(j).split('@')[0].split(':')[0]))) {
        return ctx.reply(ctx.t('akx.denied'));
      }
      ctx.chats.enable(ctx.jid);
      return ctx.reply(ctx.t('akx.on'));
    }
    if (sub === 'off') {
      ctx.chats.disable(ctx.jid);
      return ctx.reply(ctx.t('akx.off'));
    }
    if (sub === '' || sub === 'ayuda' || sub === 'help' || sub === 'menu') {
      if (!ctx.chats.isActive(ctx.jid)) return ctx.reply(ctx.t('akx.isoff'));
      return ctx.reply(ctx.helpText());
    }
  },
};
