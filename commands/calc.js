// .calc 2+2*3 → calculadora (sin eval: solo números y operaciones)
function calculate(expr) {
  const src = expr.replace(/\s+/g, '').replace(/×|x/gi, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\^/g, '**');
  if (!/^[\d.+\-*/%()]+$/.test(src.replace(/\*\*/g, '*')) || src.length > 200) return null;
  // parser recursivo: suma/resta > multiplicación/división/% > potencia > signo > paréntesis/número
  let i = 0;
  const peek = () => src[i];
  const num = () => {
    const m = src.slice(i).match(/^\d*\.?\d+/);
    if (!m) throw new Error('bad');
    i += m[0].length;
    return parseFloat(m[0]);
  };
  const atom = () => {
    if (peek() === '(') { i++; const v = sum(); if (src[i++] !== ')') throw new Error('bad'); return v; }
    if (peek() === '-') { i++; return -atom(); }
    if (peek() === '+') { i++; return atom(); }
    return num();
  };
  const pow = () => { const b = atom(); if (src.startsWith('**', i)) { i += 2; return b ** pow(); } return b; };
  const prod = () => {
    let v = pow();
    while (['*', '/', '%'].includes(peek()) && !src.startsWith('**', i)) {
      const op = src[i++]; const r = pow();
      v = op === '*' ? v * r : op === '/' ? v / r : v % r;
    }
    return v;
  };
  function sum() {
    let v = prod();
    while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = prod(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  try {
    const v = sum();
    if (i !== src.length || !Number.isFinite(v)) return null;
    return Math.round(v * 1e10) / 1e10;
  } catch {
    return null;
  }
}

module.exports = {
  name: 'calc',
  aliases: ['calcular', 'calculate'],
  category: 'other',
  calculate,
  i18n: {
    es: { summary: 'Calculadora 🧮', help: '*.calc* — Calculadora 🧮\nEj: *.calc 15*4+20* · *.calc (100-15)/3* · *.calc 2^10* · *.calc 25%7*', res: '🧮 {e} = *{v}*', bad: '⚠️ No entendí esa cuenta. Ej: *.calc 15*4+20*' },
    en: { summary: 'Calculator 🧮', help: '*.calc* — Calculator 🧮\ne.g. *.calc 15*4+20* · *.calc (100-15)/3* · *.calc 2^10* · *.calc 25%7*', res: '🧮 {e} = *{v}*', bad: '⚠️ I didn\'t get that math. e.g. *.calc 15*4+20*' },
  },
  async run(ctx) {
    if (!ctx.args.trim()) return ctx.reply(ctx.t('help'));
    const v = calculate(ctx.args);
    if (v === null) return ctx.reply(ctx.t('bad'));
    await ctx.reply(ctx.t('res', { e: ctx.args.trim(), v: v.toLocaleString(ctx.lang === 'en' ? 'en-US' : 'es-CL', { maximumFractionDigits: 10 }) }));
  },
};
