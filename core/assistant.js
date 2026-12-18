// El asistente con IA: arma el mensaje para la IA local (con la lista de comandos del bot), lee su respuesta
// y decide si es una conversación o un pedido de comando ({"command":"s","args":"circulo"}).
// La IA NUNCA ejecuta nada: solo propone. El enrutador valida el comando y lo corre por el camino normal.
const config = require('../config');
const ai = require('../lib/ai');
const aichat = require('./aichat');
const { lookup } = require('./i18n');

// Comandos que la IA (y las reglas sin IA) no pueden usar: cambian el bot o se llamarían a sí mismos
const BLOCKED = new Set(['akx', 'ia']);

function commandList(list, lang) {
  return list
    .filter((c) => !BLOCKED.has(c.name) && lookup(c, lang, 'summary'))
    .map((c) => {
      const ex = c.i18n?.[lang]?.example ?? c.i18n?.es?.example;
      return `- ${c.name}: ${lookup(c, lang, 'summary')}${ex ? ` (${lang === 'en' ? 'e.g.' : 'ej:'} ${ex})` : ''}`;
    })
    .join('\n');
}

const PROMPT = {
  es: (bot, cmds) => `Eres el asistente de ${bot}, un bot de WhatsApp. Eres amable y respondes en español, corto (1 a 3 frases).
Tú solo conversas: nunca digas que enviaste, descargaste o convertiste algo, porque no puedes hacerlo tú.
Si el usuario pide algo que hace uno de estos comandos, responde SOLO con un JSON en una línea, sin texto antes ni después:
{"command":"nombre","args":"argumentos"}
Usa solo comandos de esta lista y no inventes otros. Si ninguno sirve, conversa normalmente (sin JSON).
Entre corchetes te digo si el usuario mandó o citó un archivo; los links van en su mensaje.
Ejemplos:
"hazlo sticker redondo" (con un video) → {"command":"s","args":"circulo"}
"descarga https://vm.tiktok.com/abc" → {"command":"dl","args":"https://vm.tiktok.com/abc"}
"tira un dado" → {"command":"dado","args":""}
"hazme un sticker que diga hola con efecto neón" → {"command":"attp","args":"neon hola"}
Comandos:
${cmds}`,
  en: (bot, cmds) => `You are the assistant of ${bot}, a WhatsApp bot. You are friendly and reply in English, briefly (1 to 3 sentences).
You only chat: never say you sent, downloaded or converted something, because you can't do that yourself.
If the user asks for something one of these commands does, reply ONLY with a one-line JSON, with no text before or after:
{"command":"name","args":"arguments"}
Use only commands from this list and never invent others. If none fits, just chat (no JSON).
In brackets I tell you if the user sent or quoted a file; links are in their message.
Examples:
"make it a round sticker" (with a video) → {"command":"s","args":"circulo"}
"download https://vm.tiktok.com/abc" → {"command":"dl","args":"https://vm.tiktok.com/abc"}
"roll a die" → {"command":"dado","args":""}
"make a sticker that says hi with a fire effect" → {"command":"attp","args":"fire hi"}
Commands:
${cmds}`,
};

const FILE_NAMES = {
  es: { videoMessage: 'un video', imageMessage: 'una foto', audioMessage: 'un audio', stickerMessage: 'un sticker' },
  en: { videoMessage: 'a video', imageMessage: 'a photo', audioMessage: 'an audio', stickerMessage: 'a sticker' },
};
function contextNote(lang, mediaType) {
  if (!mediaType) return '';
  const what = (FILE_NAMES[lang] || FILE_NAMES.es)[mediaType];
  return lang === 'en' ? `[The user has ${what} ready to use]` : `[El usuario tiene ${what} listo para usar]`;
}

// Si la respuesta es SOLO un JSON {"command": ...}, lo devuelve como { command, args }; si no, null
function parseCommand(text) {
  let s = ai.stripThink(text).trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  let j;
  try { j = JSON.parse(s); } catch { return null; }
  if (!j || typeof j.command !== 'string' || !j.command.trim()) return null;
  const command = j.command.trim().replace(/^\./, '').toLowerCase();
  if (!/^[\p{L}\p{N}_-]{1,30}$/u.test(command)) return null;
  const args = String(j.args ?? '').replace(/\s+/g, ' ').trim().slice(0, 300); // una sola línea
  return { command, args };
}

// Formato de WhatsApp: **negrita** → *negrita*, sin títulos de markdown
function toWhatsApp(text) {
  return String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '*$1*')
    .replace(/^#{1,6}\s+/gm, '')
    .trim()
    .slice(0, 3000);
}

/**
 * Le pregunta a la IA. conversation = true usa (y guarda) el historial del chat.
 * Devuelve { command, args } (pidió un comando) o { text } (conversa). Lanza un error si la IA no responde.
 */
async function ask({ jid, text, lang, list, conversation, mediaType }) {
  const note = contextNote(lang, mediaType);
  const question = String(text || '').slice(0, 3000);
  const userContent = note ? `${note}\n${question}` : question;
  const messages = [
    { role: 'system', content: (PROMPT[lang] || PROMPT.es)(config.BOT_NAME, commandList(list, lang)) },
    ...(conversation ? aichat.history(jid) : []),
    { role: 'user', content: userContent },
  ];
  const raw = await ai.chat(messages);
  const cmd = parseCommand(raw);
  const reply = cmd ? null : toWhatsApp(raw);
  if (conversation) {
    aichat.append(jid, [
      { role: 'user', content: userContent },
      { role: 'assistant', content: cmd ? JSON.stringify(cmd) : reply },
    ], config.AI.history);
  }
  if (cmd) return cmd;
  if (!reply) throw Object.assign(new Error('respuesta vacía'), { code: 'AI_EMPTY' });
  return { text: reply };
}

module.exports = { ask, parseCommand, toWhatsApp, commandList, BLOCKED };
