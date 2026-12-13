// Juegos rápidos: .dado  .moneda  .elige  .bola  .ppt
// Un solo archivo con varios comandos: module.exports puede ser una lista.
const rnd = (n) => Math.floor(Math.random() * n);
const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

const BALL = {
  es: ['Sí, sin duda ✅', 'Definitivamente sí', 'Lo más probable', 'Todo indica que sí', 'Pregunta de nuevo más tarde 🔮', 'Mejor no te lo digo ahora', 'No cuentes con eso', 'Mi respuesta es no ❌', 'Muy dudoso', 'Ni lo sueñes 😂'],
  en: ['Yes, definitely ✅', 'Without a doubt', 'Most likely', 'Signs point to yes', 'Ask again later 🔮', 'Better not tell you now', "Don't count on it", 'My reply is no ❌', 'Very doubtful', 'In your dreams 😂'],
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
      if (!ctx.args.trim()) return ctx.reply(ctx.t('help'));
      const l = BALL[ctx.lang] || BALL.es;
      await ctx.reply(ctx.t('answer', { a: l[rnd(l.length)] }));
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
