// .lang es / .lang en → idioma de este chat
const { normalizeLang } = require('../core/i18n');

module.exports = {
  name: 'lang',
  aliases: ['idioma', 'language'],
  category: 'bot',
  i18n: {
    es: { summary: 'Cambia el idioma (español / English)', example: '.lang en', help: '*.lang* — Idioma 🌐\n• *.lang es* → español\n• *.lang en* → English\n_Cada chat tiene su propio idioma._' },
    en: { summary: 'Change the language (español / English)', example: '.lang es', help: '*.lang* — Language 🌐\n• *.lang es* → español\n• *.lang en* → English\n_Every chat has its own language._' },
  },
  async run(ctx) {
    const wanted = normalizeLang(ctx.args);
    if (!wanted) return ctx.reply(ctx.t('lang.current'));
    ctx.chats.setLang(ctx.jid, wanted);
    // se responde ya en el idioma nuevo
    const { makeT } = require('../core/i18n');
    await ctx.reply(makeT(this, wanted, { bot: ctx.config.BOT_NAME })('lang.set'));
  },
};
