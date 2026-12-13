// Juegos rápidos: .dado  .moneda  .elige  .bola  .ppt
// Un solo archivo con varios comandos: module.exports puede ser una lista.
const rnd = (n) => Math.floor(Math.random() * n);
const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

const BALL = {
  es: ['Sí, sin duda ✅', 'Definitivamente sí', 'Lo más probable', 'Todo indica que sí', 'Pregunta de nuevo más tarde 🔮', 'Mejor no te lo digo ahora', 'No cuentes con eso', 'Mi respuesta es no ❌', 'Muy dudoso', 'Ni lo sueñes 😂'],
  en: ['Yes, definitely ✅', 'Without a doubt', 'Most likely', 'Signs point to yes', 'Ask again later 🔮', 'Better not tell you now', "Don't count on it", 'My reply is no ❌', 'Very doubtful', 'In your dreams 😂'],
};
// Instrucciones para la IA local cuando hace de bola mágica (.bola)
const BALL_PROMPT = {
  es: 'Eres la bola mágica 🎱 de un bot de WhatsApp. Responde la pregunta del usuario en español, en 1 o 2 frases cortas, '
    + 'como una bola mágica: coherente con la pregunta, con un toque místico y divertido. No inventes datos reales '
    + '(fechas, cifras, noticias ni personas), no des consejos médicos, legales, financieros ni peligrosos, y no uses listas ni JSON. '
    + 'Escribe solo la respuesta.',
  en: 'You are the magic 8-ball 🎱 of a WhatsApp bot. Answer the user\'s question in English, in 1 or 2 short sentences, '
    + 'like a magic ball: consistent with the question, with a mystical and fun touch. Don\'t make up real facts '
    + '(dates, numbers, news or people), don\'t give medical, legal, financial or dangerous advice, and don\'t use lists or JSON. '
    + 'Write only the answer.',
};
const PPT = {
  es: { piedra: '🪨 Piedra', papel: '📄 Papel', tijera: '✂️ Tijera', alias: { piedra: 'piedra', rock: 'piedra', papel: 'papel', paper: 'papel', tijera: 'tijera', tijeras: 'tijera', scissors: 'tijera' } },
  en: { piedra: '🪨 Rock', papel: '📄 Paper', tijera: '✂️ Scissors' },
};
const BEATS = { piedra: 'tijera', papel: 'piedra', tijera: 'papel' };

module.exports = [
  {
    name: 'dado', aliases: ['dice', 'roll'], category: 'fun',
    i18n: {
      es: { summary: 'Tira un dado (o *.dado 20* para uno de 20 caras) 🎲', rolled: '🎲 Salió: *{n}* {face}' },
      en: { summary: 'Roll a die (or *.dado 20* for a 20-sided one) 🎲', rolled: '🎲 You rolled: *{n}* {face}' },
    },
    async run(ctx) {
      const sides = Math.min(Math.max(parseInt(ctx.args, 10) || 6, 2), 1000);
      const n = rnd(sides) + 1;
      await ctx.reply(ctx.t('rolled', { n, face: sides === 6 ? DICE[n - 1] : '' }));
    },
  },
  {
    name: 'moneda', aliases: ['coin', 'flip'], category: 'fun',
    i18n: {
      es: { summary: 'Cara o sello 🪙', heads: '🪙 ¡*Cara*!', tails: '🪙 ¡*Sello*!' },
      en: { summary: 'Heads or tails 🪙', heads: '🪙 *Heads*!', tails: '🪙 *Tails*!' },
    },
    async run(ctx) { await ctx.reply(ctx.t(rnd(2) ? 'heads' : 'tails')); },
  },
  {
    name: 'elige', aliases: ['choose', 'pick'], category: 'fun',
    i18n: {
      es: { summary: 'Elijo por ti entre varias opciones 🤔', help: '*.elige* — No sabes qué hacer? Yo elijo 🤔\nSepara las opciones con *|* o con *o*.\n\nEj: *.elige pizza | sushi | completos*\nEj: *.elige dormir o estudiar*', pick: '🤔 Elijo... *{x}*' },
      en: { summary: 'I choose for you between options 🤔', help: '*.elige* — Can\'t decide? I\'ll choose 🤔\nSplit the options with *|* or *or*.\n\ne.g. *.elige pizza | sushi | tacos*\ne.g. *.elige sleep or study*', pick: '🤔 I choose... *{x}*' },
    },
    async run(ctx) {
      const opts = ctx.args.split(/\s*\|\s*|\s+o\s+|\s+or\s+|\s*,\s*/i).map((x) => x.trim()).filter(Boolean);
      if (opts.length < 2) return ctx.reply(ctx.t('help'));
      await ctx.reply(ctx.t('pick', { x: opts[rnd(opts.length)] }));
    },
  },
  {
    name: 'bola', aliases: ['8ball', 'pregunta', 'ask'], category: 'fun',
    i18n: {
      es: { summary: 'La bola mágica responde tu pregunta 🎱', help: '*.bola* — Hazle una pregunta de sí o no 🎱\nEj: *.bola ¿Voy a aprobar el ramo?*', answer: '🎱 {a}' },
      en: { summary: 'The magic ball answers your question 🎱', help: '*.bola* — Ask a yes/no question 🎱\ne.g. *.bola Will I pass the exam?*', answer: '🎱 {a}' },
    },
    async run(ctx) {
      const question = ctx.args.trim();
      if (!question) return ctx.reply(ctx.t('help'));
      // Si la IA local está conectada, responde ella como bola mágica; si no (o falla/tarda), una frase fija
      const fromAI = ctx.ai?.complete
        ? await ctx.ai.complete(BALL_PROMPT[ctx.lang] || BALL_PROMPT.es, question, { timeoutMs: Math.min(require('../config').AI.timeoutMs, 20000) })
        : null;
      const a = fromAI && !/^[[{]/.test(fromAI) ? fromAI.slice(0, 300) : null; // un JSON o algo raro no sirve
      const l = BALL[ctx.lang] || BALL.es;
      await ctx.reply(ctx.t('answer', { a: a || l[rnd(l.length)] }));
    },
  },
  {
    name: 'ppt', aliases: ['rps'], category: 'fun',
    i18n: {
      es: { summary: 'Piedra, papel o tijera contra el bot ✂️', help: '*.ppt* — Piedra, papel o tijera ✂️\nEscribe *.ppt piedra*, *.ppt papel* o *.ppt tijera*', res: 'Tú: {me}\nYo: {bot}\n\n{r}', win: '🎉 ¡Ganaste!', lose: '😎 ¡Gané yo!', tie: '🤝 Empate' },
      en: { summary: 'Rock, paper, scissors against the bot ✂️', help: '*.ppt* — Rock, paper, scissors ✂️\nType *.ppt rock*, *.ppt paper* or *.ppt scissors*', res: 'You: {me}\nMe: {bot}\n\n{r}', win: '🎉 You win!', lose: '😎 I win!', tie: '🤝 Tie' },
    },
    async run(ctx) {
      const me = PPT.es.alias[ctx.args.trim().toLowerCase()];
      if (!me) return ctx.reply(ctx.t('help'));
      const bot = Object.keys(BEATS)[rnd(3)];
      const r = me === bot ? 'tie' : BEATS[me] === bot ? 'win' : 'lose';
      const L = PPT[ctx.lang] || PPT.es;
      await ctx.reply(ctx.t('res', { me: L[me], bot: L[bot], r: ctx.t(r) }));
    },
  },
];
// Las frases fijas de .bola (para las pruebas)
module.exports.BALL = BALL;
