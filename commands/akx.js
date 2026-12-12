// .akx on / .akx off / .akx ayuda → controla el bot en el chat
module.exports = {
  name: 'akx',
  always: true, // tiene que funcionar aunque el bot esté apagado en este chat
  summary: '*.akx on* / *.akx off* → enciende o apaga el bot en este chat',
  async run(ctx) {
    const sub = ctx.args.toLowerCase();
    if (sub === 'on') {
      ctx.chats.enable(ctx.jid);
      return ctx.reply(`✅ *${ctx.config.BOT_NAME} activado* en este chat.\nEscribe *.akx ayuda* para ver los comandos.`);
    }
    if (sub === 'off') {
      ctx.chats.disable(ctx.jid);
      return ctx.reply(`💤 ${ctx.config.BOT_NAME} desactivado en este chat. Para volver: *.akx on*`);
    }
    if (sub === 'ayuda' || sub === 'help' || sub === '') {
      if (!ctx.chats.isActive(ctx.jid)) return ctx.reply('El bot está apagado en este chat. Escribe *.akx on* para activarlo.');
      return ctx.reply(ctx.helpText());
    }
  },
};
