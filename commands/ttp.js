// Stickers de puro texto:
//   .ttp texto            → sticker quieto, letras blancas
//   .attp texto           → animado, cambia de colores (arcoíris)
//   .attp <estilo> texto  → animado con un estilo (neon, fuego, glitch...: ver lib/textsticker.js)
//   .estilos              → manda una muestra de cada estilo
const { textSticker, animatedText, splitStyle, STYLES, STYLE_IDS } = require('../lib/textsticker');
const { sendStaticSticker } = require('../lib/stickers');

const MAX_LEN = 80;

// Textos que usan .attp y .estilos (los dos mandan las muestras)
const SHARED = {
  es: {
    stylesIntro: '🎨 *Estilos para .attp*\nTe mando una muestra de cada uno 👇',
    stylesOutro: '👉 *¿Cómo se usa?*\n1️⃣ Escribe *.attp*\n2️⃣ El nombre del estilo\n3️⃣ Tu texto\n\nEj: *.attp neon Hola* · *.attp fuego Feliz cumple*\nSin estilo sale arcoíris 🌈',
    n_escribir: 'Escribir', n_tambalear: 'Tambalear', n_neon: 'Neón', n_arcoiris: 'Arcoíris', n_latido: 'Latido',
    n_rebote: 'Rebote', n_temblor: 'Temblor', n_glitch: 'Glitch', n_fuego: 'Fuego', n_aparecer: 'Aparecer',
  },
  en: {
    stylesIntro: '🎨 *Styles for .attp*\nHere is a sample of each one 👇',
    stylesOutro: '👉 *How to use it*\n1️⃣ Type *.attp*\n2️⃣ The style name\n3️⃣ Your text\n\ne.g. *.attp neon Hello* · *.attp fire Happy birthday*\nWithout a style you get rainbow 🌈',
    n_escribir: 'Type', n_tambalear: 'Wobble', n_neon: 'Neon', n_arcoiris: 'Rainbow', n_latido: 'Pulse',
    n_rebote: 'Bounce', n_temblor: 'Shake', n_glitch: 'Glitch', n_fuego: 'Fire', n_aparecer: 'Fade',
  },
};

const STYLE_LIST = {
  es: '⌨️ *escribir* — letras una por una, como si alguien escribiera\n'
    + '〰️ *tambalear* — se mueve de lado a lado\n'
    + '💡 *neon* — letras que brillan como un letrero\n'
    + '🌈 *arcoiris* — cambia de colores (el normal)\n'
    + '💓 *latido* — crece y se achica\n'
    + '🏀 *rebote* — cae y rebota\n'
    + '📳 *temblor* — tiembla\n'
    + '📺 *glitch* — como una tele que falla\n'
    + '🔥 *fuego* — letras de fuego\n'
    + '🌫️ *aparecer* — aparece de a poco',
  en: '⌨️ *type* — letters appear one by one, like typing\n'
    + '〰️ *wobble* — sways side to side\n'
    + '💡 *neon* — glowing letters, like a sign\n'
    + '🌈 *rainbow* — changes colors (the default)\n'
    + '💓 *pulse* — grows and shrinks\n'
    + '🏀 *bounce* — falls and bounces\n'
    + '📳 *shake* — shakes\n'
    + '📺 *glitch* — like a broken TV\n'
    + '🔥 *fire* — letters on fire\n'
    + '🌫️ *fade* — fades in slowly',
};

// Las muestras se hacen una vez y se guardan (son siempre iguales)
const samples = new Map();
async function sendSamples(ctx) {
  await ctx.reply(ctx.t('stylesIntro'));
  const made = await ctx.tracked(async () => {
    const out = [];
    for (const id of STYLE_IDS) {
      const label = ctx.t(`n_${id}`);
      const k = `${id}|${label}`;
      if (!samples.has(k)) samples.set(k, (await animatedText(label, id)).webp);
      out.push([id, samples.get(k)]);
    }
    return out;
  });
  for (const [id, webp] of made) await sendStaticSticker(ctx, webp, `.attp ${STYLES[id].key[ctx.lang] || id}`);
  await ctx.reply(ctx.t('stylesOutro'));
}

module.exports = [
  {
    name: 'ttp',
    aliases: ['texto', 'text'],
    category: 'sticker',
    heavy: true,
    i18n: {
      es: {
        summary: 'Sticker de puro texto, letras blancas ✍️',
        example: '.ttp Buenos días',
        help: '*.ttp* — Sticker de texto ✍️\n\n1️⃣ Escribe *.ttp* y tu texto\n   Ej: *.ttp Hola a todos*\n2️⃣ Te llega un sticker con letras blancas\n\n¿Lo quieres con movimiento? Usa *.attp* (mira *.estilos*)\nMáx 80 letras.',
        none: '✍️ Escribe el texto. Ej: *.ttp Buenos días*',
      },
      en: {
        summary: 'Text-only sticker, white letters ✍️',
        example: '.ttp Good morning',
        help: '*.ttp* — Text sticker ✍️\n\n1️⃣ Type *.ttp* and your text\n   e.g. *.ttp Hi everyone*\n2️⃣ You get a sticker with white letters\n\nWant it moving? Use *.attp* (see *.styles*)\nMax 80 characters.',
        none: '✍️ Write the text. e.g. *.ttp Good morning*',
      },
    },
    async run(ctx) {
      const text = ctx.args.trim().slice(0, MAX_LEN);
      if (!text) return ctx.reply(ctx.t('none'));
      const webp = await ctx.tracked(() => textSticker(text));
      await sendStaticSticker(ctx, webp, text);
    },
  },
  {
    name: 'attp',
    category: 'sticker',
    heavy: true,
    i18n: {
      es: {
        ...SHARED.es,
        summary: 'Sticker de texto animado ✨ (estilos: escribir, tambalear, neon, arcoiris, latido, rebote, temblor, glitch, fuego, aparecer)',
        example: '.attp neon Hola',
        help: `*.attp* — Sticker de texto animado ✨\n\n*¿Cómo se usa?*\n1️⃣ Escribe *.attp* y tu texto → cambia de colores 🌈\n   Ej: *.attp Feliz cumple*\n2️⃣ ¿Otro estilo? Pon su nombre antes del texto\n   Ej: *.attp neon Hola* · *.attp fuego Te quiero*\n3️⃣ Para ver una muestra de todos: *.estilos*\n\n*Estilos:*\n${STYLE_LIST.es}\n\nMáx 80 letras.`,
        none: '✍️ Escribe el texto. Ej: *.attp Feliz cumple* o *.attp neon Hola*\nEstilos: *.estilos*',
      },
      en: {
        ...SHARED.en,
        summary: 'Animated text sticker ✨ (styles: type, wobble, neon, rainbow, pulse, bounce, shake, glitch, fire, fade)',
        example: '.attp neon Hello',
        help: `*.attp* — Animated text sticker ✨\n\n*How to use it*\n1️⃣ Type *.attp* and your text → it changes colors 🌈\n   e.g. *.attp Happy birthday*\n2️⃣ Another style? Put its name before the text\n   e.g. *.attp neon Hello* · *.attp fire Love you*\n3️⃣ To see a sample of all of them: *.styles*\n\n*Styles:*\n${STYLE_LIST.en}\n\nMax 80 characters.`,
        none: '✍️ Write the text. e.g. *.attp Happy birthday* or *.attp neon Hello*\nStyles: *.styles*',
      },
    },
    async run(ctx) {
      if (/^(estilos|styles)$/i.test(ctx.args.trim())) return sendSamples(ctx);
      const { style, text: raw } = splitStyle(ctx.args);
      const text = raw.slice(0, MAX_LEN);
      if (!text) return ctx.reply(ctx.t('none'));
      const webp = await ctx.tracked(() => textSticker(text, { animated: true, style }));
      await sendStaticSticker(ctx, webp, text);
    },
  },
  {
    name: 'estilos',
    aliases: ['styles'],
    category: 'sticker',
    heavy: true,
    i18n: {
      es: {
        ...SHARED.es,
        summary: 'Muestra los estilos de *.attp* (texto animado) 🎨',
        example: '.estilos',
        help: `*.estilos* — Te mando un sticker de muestra de cada estilo de *.attp* 🎨\n\nDespués elige uno: *.attp neon Hola*\n\n*Estilos:*\n${STYLE_LIST.es}`,
      },
      en: {
        ...SHARED.en,
        summary: 'Shows the *.attp* styles (animated text) 🎨',
        example: '.styles',
        help: `*.styles* — I send you a sample sticker of each *.attp* style 🎨\n\nThen pick one: *.attp neon Hello*\n\n*Styles:*\n${STYLE_LIST.en}`,
      },
    },
    async run(ctx) {
      return sendSamples(ctx);
    },
  },
];
