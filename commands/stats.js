// .stats → cuántos stickers y descargas llevas
module.exports = {
  name: 'stats',
  aliases: ['estadisticas', 'perfil', 'profile'],
  category: 'bot',
  i18n: {
    es: {
      summary: 'Cuántos stickers y descargas llevas 🏆',
      res: '🏆 *Tus números en {bot}*\n🎬 Stickers: *{s}*\n📥 Descargas: *{d}*\n🏅 Nivel: {level}\n\n🌍 En total el bot lleva {ts} stickers y {td} descargas.',
      levels: 'Novato 🐣|Aprendiz 🙂|Fan 😎|Experto 🔥|Leyenda 👑',
    },
    en: {
      summary: 'How many stickers and downloads you have 🏆',
      res: '🏆 *Your numbers on {bot}*\n🎬 Stickers: *{s}*\n📥 Downloads: *{d}*\n🏅 Level: {level}\n\n🌍 In total the bot has made {ts} stickers and {td} downloads.',
      levels: 'Rookie 🐣|Apprentice 🙂|Fan 😎|Expert 🔥|Legend 👑',
    },
  },
  async run(ctx) {
    const me = ctx.stats.get(ctx.jid), all = ctx.stats.total();
    const n = (me.stickers || 0) + (me.downloads || 0);
    const levels = ctx.t('levels').split('|');
    const level = levels[n >= 200 ? 4 : n >= 75 ? 3 : n >= 25 ? 2 : n >= 5 ? 1 : 0];
    await ctx.reply(ctx.t('res', { s: me.stickers || 0, d: me.downloads || 0, level, ts: all.stickers || 0, td: all.downloads || 0 }));
  },
};
