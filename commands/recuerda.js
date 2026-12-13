// .recuerda 30m sacar la ropa → el bot te escribe cuando llega la hora
const reminders = require('../core/reminders');

module.exports = {
  name: 'recuerda',
  aliases: ['recordar', 'remind', 'recordatorio'],
  category: 'other',
  i18n: {
    es: {
      summary: 'Te aviso más tarde de algo ⏰',
      help: `*.recuerda* — Recordatorios ⏰

*¿Cómo se usa?* Escribe cuánto falta y qué te recuerdo:
• *.recuerda 30m sacar la ropa* → en 30 minutos
• *.recuerda 2h llamar a la tía* → en 2 horas
• *.recuerda 1d pagar la cuenta* → mañana a esta hora
• *.recuerda 1h30m apagar el horno*
_(s = segundos, m = minutos, h = horas, d = días)_

• *.recuerda lista* → tus recordatorios
• *.recuerda borrar 1* → borra el número 1`,
      ok: '⏰ Listo, te aviso en *{when}*: _{text}_',
      fire: '⏰ *Recordatorio:* {text}',
      none: '📭 No tienes recordatorios pendientes.',
      list: '⏰ *Tus recordatorios:*\n{items}\n\nPara borrar: *.recuerda borrar 1*',
      deleted: '🗑️ Borrado: _{text}_',
      notfound: '⚠️ No existe ese número. Mira *.recuerda lista*',
      full: '⚠️ Ya tienes {max} recordatorios. Borra alguno con *.recuerda borrar 1*',
      toolong: '⚠️ Máximo 30 días.',
    },
    en: {
      summary: 'I remind you of something later ⏰',
      help: `*.recuerda* — Reminders ⏰

*How do I use it?* Type how long from now and what to remind you:
• *.recuerda 30m take out the laundry* → in 30 minutes
• *.recuerda 2h call mom* → in 2 hours
• *.recuerda 1d pay the bill* → tomorrow at this time
• *.recuerda 1h30m turn off the oven*
_(s = seconds, m = minutes, h = hours, d = days)_

• *.recuerda list* → your reminders
• *.recuerda delete 1* → deletes number 1`,
      ok: '⏰ Done, I\'ll remind you in *{when}*: _{text}_',
      fire: '⏰ *Reminder:* {text}',
      none: '📭 You have no pending reminders.',
      list: '⏰ *Your reminders:*\n{items}\n\nTo delete: *.recuerda delete 1*',
      deleted: '🗑️ Deleted: _{text}_',
      notfound: '⚠️ That number doesn\'t exist. See *.recuerda list*',
      full: '⚠️ You already have {max} reminders. Delete one with *.recuerda delete 1*',
      toolong: '⚠️ 30 days max.',
    },
  },
  async run(ctx) {
    const [first, ...rest] = ctx.args.trim().split(/\s+/);
    const f = (first || '').toLowerCase();
    const human = (ms) => {
      const m = Math.round(ms / 60000);
      if (m < 1) return `${Math.round(ms / 1000)} s`;
      if (m < 60) return `${m} min`;
      const h = Math.floor(m / 60), d = Math.floor(h / 24);
      return d ? `${d}d ${h % 24}h` : `${h}h ${m % 60 ? (m % 60) + 'min' : ''}`.trim();
    };
    if (['lista', 'list', 'ver'].includes(f)) {
      const mine = reminders.ofChat(ctx.jid);
      if (!mine.length) return ctx.reply(ctx.t('none'));
      const now = Date.now();
      const items = mine.map((r, i) => `${i + 1}. _${r.label}_ (${human(r.at - now)})`).join('\n');
      return ctx.reply(ctx.t('list', { items }));
    }
    if (['borrar', 'delete', 'del', 'quitar'].includes(f)) {
      const r = reminders.remove(ctx.jid, parseInt(rest[0], 10) - 1);
      return ctx.reply(r ? ctx.t('deleted', { text: r.label }) : ctx.t('notfound'));
    }
    const ms = reminders.parseDelay(f);
    const text = rest.join(' ').trim().slice(0, 300);
    if (!ms || !text) return ctx.reply(ctx.t('help'));
    if (ms > 30 * 86400000) return ctx.reply(ctx.t('toolong'));
    const ok = reminders.add(ctx.jid, Date.now() + ms, ctx.t('fire', { text }), text);
    if (!ok) return ctx.reply(ctx.t('full', { max: reminders.MAX_PER_CHAT }));
    await ctx.reply(ctx.t('ok', { when: human(ms), text }));
  },
};
