// .encuesta Pregunta | opción 1 | opción 2 → encuesta de WhatsApp
module.exports = {
  name: 'encuesta',
  aliases: ['poll', 'votacion'],
  category: 'fun',
  i18n: {
    es: {
      summary: 'Crea una encuesta de WhatsApp 📊',
      help: '*.encuesta* — Encuesta 📊\nEscribe la pregunta y las opciones separadas por *|*\n\nEj: *.encuesta ¿Qué comemos? | Pizza | Sushi | Completos*\n_De 2 a 12 opciones._',
    },
    en: {
      summary: 'Create a WhatsApp poll 📊',
      help: '*.encuesta* — Poll 📊\nType the question and the options split by *|*\n\ne.g. *.encuesta What do we eat? | Pizza | Sushi | Tacos*\n_2 to 12 options._',
    },
  },
  async run(ctx) {
    const [q, ...opts] = ctx.args.split('|').map((x) => x.trim()).filter(Boolean);
    const values = [...new Set(opts)].slice(0, 12);
    if (!q || values.length < 2) return ctx.reply(ctx.t('help'));
    await ctx.send({ poll: { name: q.slice(0, 255), values: values.map((v) => v.slice(0, 100)), selectableCount: 1 } });
  },
};
