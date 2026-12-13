// .ia → hablar con la IA local (Ollama). ".ia pregunta" responde; ".ia on" activa el modo conversación del chat.
// La IA solo conversa o PROPONE un comando del bot; el enrutador lo valida y lo ejecuta por el camino normal.
const aichat = require('../core/aichat');
const ai = require('../lib/ai');

module.exports = {
  name: 'ia',
  aliases: ['ai'],
  category: 'other',
  i18n: {
    es: {
      summary: 'Habla con la IA: pregúntale algo o conversa sin escribir el punto 🤖',
      example: '.ia ¿qué es un agujero negro?  ·  .ia on',
      help: `*.ia* — Hablar con la IA 🤖

*Preguntar algo*
1️⃣ Escribe *.ia* y tu pregunta.
   Ej: *.ia ¿qué es un agujero negro?*

*Conversar sin escribir el punto*
1️⃣ Escribe *.ia on*
2️⃣ Escríbeme normal, como a una persona. Me acuerdo de los últimos mensajes.
3️⃣ Si me pides algo que sé hacer (_"hazlo sticker redondo"_), te aviso qué entendí y lo hago.
4️⃣ Para terminar: *.ia off*  ·  Para que olvide la charla: *.ia olvidar*

💡 Funciona con una IA instalada en el equipo del bot (Ollama). Si está apagada, los demás comandos siguen funcionando.`,
      on: '🤖 *Modo conversación activado.* Escríbeme normal, sin punto. Para terminar: *.ia off*',
      off: '💤 Modo conversación desactivado. Igual puedes preguntarme con *.ia tu pregunta*',
      forgot: '🧹 Listo, olvidé nuestra conversación en este chat.',
      onlyAsk: '🤖 En este chat respondo solo con *.ia tu pregunta*. El modo conversación es para chats privados.',
      status: '🤖 *IA:* {state}\n💬 *Modo conversación aquí:* {mode}\n\nEscribe *.ia ayuda* para ver cómo usarla.',
      stateOk: 'conectada ✅ ({model})',
      stateOff: 'apagada 💤',
      stateNoModel: 'falta el modelo {model} ⚠️',
      modeOn: 'activado',
      modeOff: 'desactivado',
    },
    en: {
      summary: 'Talk to the AI: ask it something or chat without typing the dot 🤖',
      example: '.ia what is a black hole?  ·  .ia on',
      help: `*.ia* — Talk to the AI 🤖

*Ask something*
1️⃣ Type *.ia* and your question.
   e.g. *.ia what is a black hole?*

*Chat without typing the dot*
1️⃣ Type *.ia on*
2️⃣ Write to me normally, like to a person. I remember the last messages.
3️⃣ If you ask for something I can do (_"make it a round sticker"_), I tell you what I understood and do it.
4️⃣ To stop: *.ia off*  ·  To make me forget the chat: *.ia olvidar*

💡 It uses an AI installed on the bot's machine (Ollama). If it's off, all the other commands still work.`,
      on: '🤖 *Chat mode on.* Write to me normally, without the dot. To stop: *.ia off*',
      off: '💤 Chat mode off. You can still ask me with *.ia your question*',
      forgot: '🧹 Done, I forgot our conversation in this chat.',
      onlyAsk: '🤖 In this chat I only answer *.ia your question*. Chat mode is for private chats.',
      status: '🤖 *AI:* {state}\n💬 *Chat mode here:* {mode}\n\nType *.ia help* to see how to use it.',
      stateOk: 'connected ✅ ({model})',
      stateOff: 'off 💤',
      stateNoModel: 'model {model} is missing ⚠️',
      modeOn: 'on',
      modeOff: 'off',
    },
  },

  async run(ctx) {
    const sub = ctx.args.toLowerCase().trim();

    if (['on', 'activar', 'encender'].includes(sub)) {
      if (ctx.shared) return ctx.reply(ctx.t('onlyAsk'));
      aichat.setOn(ctx.jid, true);
      const s = await ai.status();
      return ctx.reply(s.ok && s.hasModel ? ctx.t('on') : `${ctx.t('on')}\n\n${ctx.t('ai.down')}`);
    }
    if (['off', 'desactivar', 'apagar'].includes(sub)) {
      aichat.setOn(ctx.jid, false);
      return ctx.reply(ctx.t('off'));
    }
    if (['olvidar', 'olvida', 'forget', 'reset', 'borrar'].includes(sub)) {
      aichat.forget(ctx.jid);
      return ctx.reply(ctx.t('forgot'));
    }
    if (!sub || sub === 'estado' || sub === 'status') {
      const s = await ai.status();
      const state = !s.ok ? ctx.t('stateOff') : s.hasModel ? ctx.t('stateOk', { model: s.model }) : ctx.t('stateNoModel', { model: s.model });
      return ctx.reply(ctx.t('status', { state, mode: ctx.t(aichat.isOn(ctx.jid) && !ctx.shared ? 'modeOn' : 'modeOff') }));
    }
    return ctx.ai.ask(ctx.args);
  },
};
