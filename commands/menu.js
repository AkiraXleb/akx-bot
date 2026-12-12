// .menu → lista de comandos agrupada, en el idioma del chat
module.exports = {
  name: 'menu',
  aliases: ['ayuda', 'help', 'comandos', 'commands', 'start'],
  category: 'bot',
  i18n: {
    es: { summary: 'Muestra todo lo que puedo hacer', example: '.menu' },
    en: { summary: 'Shows everything I can do', example: '.menu' },
  },
  async run(ctx) {
    await ctx.reply(ctx.helpText());
  },
};
