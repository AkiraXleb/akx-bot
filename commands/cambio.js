// .cambio 100 usd clp → conversión de monedas (open.er-api.com, gratis y sin clave)
let cache = { at: 0, base: null, rates: null };

async function rates() {
  if (cache.rates && Date.now() - cache.at < 3 * 3600 * 1000) return cache.rates;
  const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  if (j.result !== 'success') throw new Error('respuesta rara');
  cache = { at: Date.now(), rates: j.rates };
  return j.rates;
}

const ALIAS = { dolar: 'USD', dolares: 'USD', 'dólar': 'USD', 'dólares': 'USD', peso: 'CLP', pesos: 'CLP', euro: 'EUR', euros: 'EUR', sol: 'PEN', soles: 'PEN', real: 'BRL', reales: 'BRL', yen: 'JPY' };
const code = (x) => (ALIAS[String(x || '').toLowerCase()] || String(x || '').toUpperCase());

module.exports = {
  name: 'cambio',
  aliases: ['dolar', 'divisa', 'convert', 'currency'],
  category: 'other',
  i18n: {
    es: {
      summary: 'Convierte monedas (dólar, peso, euro...) 💱',
      help: '*.cambio* — Monedas 💱\n• *.cambio 100 usd clp* → 100 dólares en pesos chilenos\n• *.cambio 50 eur ars*\n• *.dolar* → cuánto vale el dólar en pesos chilenos\n_Usa códigos de 3 letras: USD, CLP, EUR, ARS, MXN, PEN, COP, BRL..._',
      res: '💱 {a} {from} = *{b} {to}*\n_Tasa: 1 {from} = {rate} {to}_',
      bad: '⚠️ No conozco la moneda "{c}". Usa códigos como USD, CLP, EUR, ARS, MXN.',
      fail: '⚠️ No pude consultar el cambio ahora. Intenta en un rato.',
      locale: 'es-CL',
    },
    en: {
      summary: 'Convert currencies (dollar, euro, peso...) 💱',
      help: '*.cambio* — Currencies 💱\n• *.cambio 100 usd eur* → 100 dollars in euros\n• *.cambio 50 gbp jpy*\n• *.dolar* → the dollar in Chilean pesos\n_Use 3-letter codes: USD, EUR, GBP, CLP, MXN, JPY..._',
      res: '💱 {a} {from} = *{b} {to}*\n_Rate: 1 {from} = {rate} {to}_',
      bad: '⚠️ I don\'t know the currency "{c}". Use codes like USD, EUR, GBP, CLP, MXN.',
      fail: '⚠️ I couldn\'t get exchange rates right now. Try again later.',
      locale: 'en-US',
    },
  },
  async run(ctx) {
    let parts = ctx.args.replace(/\b(a|en|to|in)\b/gi, ' ').split(/\s+/).filter(Boolean);
    if (/^\.dolar\b/i.test(ctx.text) && !parts.length) parts = ['1', 'USD', 'CLP'];
    if (parts.length && isNaN(parseFloat(parts[0].replace(',', '.')))) parts.unshift('1');
    const [amountRaw, fromRaw, toRaw] = parts;
    if (!fromRaw) return ctx.reply(ctx.t('help'));
    const amount = parseFloat(String(amountRaw).replace(/\./g, '').replace(',', '.')) || 1;
    const from = code(fromRaw), to = code(toRaw || (from === 'CLP' ? 'USD' : 'CLP'));
    let r;
    try { r = await rates(); } catch (e) { console.error('cambio:', e.message); return ctx.reply(ctx.t('fail')); }
    for (const c of [from, to]) if (!r[c]) return ctx.reply(ctx.t('bad', { c }));
    const rate = r[to] / r[from];
    const fmt = (n) => n.toLocaleString(ctx.t('locale'), { maximumFractionDigits: n < 1 ? 6 : 2 });
    await ctx.reply(ctx.t('res', { a: fmt(amount), from, b: fmt(amount * rate), to, rate: fmt(rate) }));
  },
};
