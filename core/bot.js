// Conexión con WhatsApp y enrutador de mensajes → comandos
const crypto = require('crypto');
const path = require('path');
const readline = require('readline');
const pino = require('pino');
const qrcode = require('qrcode-terminal');

const config = require('../config');
const chats = require('./chats');
const jobs = require('./jobs');
const ratelimit = require('./ratelimit');
const stats = require('./stats');
const reminders = require('./reminders');
const extensions = require('./extensions');
const filemenu = require('./filemenu');
const intent = require('./intent');
const aichat = require('./aichat');
const assistant = require('./assistant');
const ai = require('../lib/ai');
const { extractUrl } = require('../lib/downloader');
const { unwrap, getText, quotedText, docFlag, asDocument } = require('./messages');
const { loadCommands, buildHelp, suggest } = require('./commands');
const { makeT, lookup } = require('./i18n');

const logger = pino({ level: 'silent' });

// Baileys 7 es ESM, se carga con import()
let B;
async function loadBaileys() {
  if (!B) {
    const mod = await import('@whiskeysockets/baileys');
    B = { ...mod, makeWASocket: mod.default?.default || mod.default || mod.makeWASocket };
  }
  return B;
}

/**
 * Devuelve la función que atiende cada mensaje. Está separada de la conexión para poder probarla.
 */
function createHandler({ baileys, commands = loadCommands(), chatStore = chats, log = logger, ext = extensions.load() }) {
  const langOf = (jid) => (chatStore.getLang && chatStore.getLang(jid)) || config.DEFAULT_LANG;
  jobs.setLimit(config.MAX_PARALLEL_JOBS);
  const own = ownMessages(baileys);
  // "La IA está apagada": en modo conversación se avisa como mucho una vez cada 5 minutos por chat
  const lastAiWarning = new Map();
  const mayWarn = (jid) => {
    const now = Date.now();
    if (now - (lastAiWarning.get(jid) || 0) < 5 * 60 * 1000) return false;
    lastAiWarning.set(jid, now);
    return true;
  };

  return async function handle(rawSock, msg) {
    if (!msg.message) return;
    // El bot nunca se responde a sí mismo: lo que él mandó también llega como "fromMe"
    if (msg.key.fromMe && own.has(msg.key.id)) return;
    const sock = own.wrap(rawSock); // todo lo que se mande desde aquí queda anotado como propio
    const jid = msg.key.remoteJid;
    // Solo chats privados. Una extensión privada (carpeta private/) puede aceptar otros chats con accepts(jid).
    let shared = false;
    if (!chatStore.isPrivateChat(jid)) {
      try { shared = Boolean(ext.accepts && ext.gate && ext.accepts(jid)); } catch {}
      if (!shared) return;
    }

    // Quién escribe: en privado es el chat; en otros chats, el participante (con su número si WhatsApp lo da)
    const senders = (shared ? [msg.key.participant, msg.key.participantAlt] : [jid, msg.key.remoteJidAlt]).filter(Boolean);
    if (ext.onMessage) { try { ext.onMessage({ jid, msg, senders, shared }); } catch {} }
    let isOwner = Boolean(ext.isOwner && ext.isOwner(senders, Boolean(msg.key.fromMe)));

    const m = unwrap(msg.message);
    const text = getText(m);
    const lang = langOf(jid);

    // ¿Trae un comando que existe? Un archivo con "." o con un texto que no es comando se trata como sin comando.
    const name = (text.match(/^\.(\S+)/) || [])[1];
    const isCommand = Boolean(name && commands.map.has(name.toLowerCase()));

    // Mensajes sin comando: solo en chats privados con el bot activo, y solo si los manda la otra persona
    // o si es tu chat contigo mismo. Lo que tú mandas a tus contactos nunca abre el menú ni le habla a la IA.
    // (En los chats que acepta una extensión privada no hay nada de esto: ahí solo funcionan los comandos con punto.)
    const privateOk = !shared && chatStore.isActive(jid) && (!msg.key.fromMe || isSelfChat(rawSock, msg));
    if (!isCommand && privateOk) {
      const quotedId = quotedIdOf(m);
      const plain = Boolean(text) && !text.startsWith('.');
      // 1) ¿Respondió con el número de una opción del menú? Si cita un mensaje (el menú o el archivo), se usa ese;
      //    si no, el último menú abierto.
      const choice = plain && config.FILE_MENU ? filemenu.pick(jid, text, quotedId) : null;
      if (choice) return dispatch(choice.msg, unwrap(choice.msg.message), choice.command);
      const media = filemenu.mediaOf(m);
      if (plain) {
        // 2) Pedidos con palabras, sin IA: "pásalo a sticker", "solo el audio", "descarga <link>"...
        const target = mediaTarget(msg, m, quotedId);
        const url = extractUrl(text) || extractUrl(quotedText(m));
        const wanted = intent.detect({ text, media: target?.type, url, fromMenu: !!target?.fromMenu });
        // (un sticker de puro texto no usa ningún archivo: responde al mensaje de la persona)
        if (wanted) return runSuggested(wanted.command, wanted.args, wanted.textOnly ? null : target, msg);
        // 3) Modo conversación con la IA (".ia on"): los mensajes de texto van a la IA; los archivos, al menú
        if (!media && aichat.isOn(jid)) return askAI(msg, m, text, true);
      }
      // 4) Menú según el archivo
      const options = media && config.FILE_MENU ? filemenu.optionsFor(media.type, media.node, commands.map) : [];
      if (options.length) {
        const entry = filemenu.remember(jid, msg, options);
        const t = makeT(null, lang, { bot: config.BOT_NAME });
        const sent = await sock.sendMessage(jid, { text: filemenu.render(t, media.type, options) }, { quoted: msg });
        entry.menuId = sent?.key?.id || null; // para reconocer las respuestas que citan este menú
        return sent;
      }
    }
    if (!text.startsWith('.')) return;
    return dispatch(msg, m, text);

    // ¿Sobre qué archivo se trabaja? El del mensaje, el citado, o el del menú abierto (citado o el último).
    // → { msg, m, type } o null
    function mediaTarget(msgX, mX, quotedId) {
      const here = filemenu.mediaOf(mX);
      if (here) return { msg: msgX, m: mX, type: here.type };
      const quoted = filemenu.mediaOf(unwrap(contextOf(mX)?.quotedMessage));
      if (quoted) return { msg: msgX, m: mX, type: quoted.type }; // los comandos buscan solos el archivo citado
      if (shared) return null;
      const e = filemenu.entry(jid, quotedId);
      if (!e) return null;
      const em = unwrap(e.msg.message);
      return { msg: e.msg, m: em, type: filemenu.mediaOf(em)?.type || null, fromMenu: true };
    }

    // Ejecuta un comando que propuso la IA o las reglas sin IA. Solo comandos que existen (y no los bloqueados);
    // avisa "🤖 Entendí: .s circulo" y lo corre por el camino normal (permisos, límite por minuto, chat activo...).
    async function runSuggested(command, args, target, quoteMsg) {
      const t = makeT(null, lang, { bot: config.BOT_NAME });
      const cmd = commands.map.get(String(command || '').toLowerCase());
      if (!cmd || assistant.BLOCKED.has(cmd.name)) {
        return sock.sendMessage(jid, { text: t('ai.unknown') }, { quoted: quoteMsg });
      }
      const line = `.${cmd.name}${args ? ` ${args}` : ''}`;
      await sock.sendMessage(jid, { text: t('ai.understood', { cmd: line }) }, { quoted: quoteMsg });
      return dispatch(target?.msg || quoteMsg, target?.m || unwrap(quoteMsg.message), line);
    }

    // Una respuesta suelta de la IA para un comando (ej: .bola). Nunca lanza error: devuelve null y el comando
    // usa su respuesta de siempre. Cuenta para el límite por minuto de la IA.
    async function completeAI(system, prompt, { timeoutMs } = {}) {
      if (!config.AI.enabled) return null;
      const who = shared ? `${jid}|${senders[0]}` : jid;
      if (!ratelimit.allow(`${who}|ia`, config.AI.perMinute)) return null;
      try {
        const out = assistant.toWhatsApp(await ai.chat([{ role: 'system', content: system }, { role: 'user', content: prompt }], { timeoutMs }));
        return out || null;
      } catch (e) {
        console.error('IA:', e.message);
        return null;
      }
    }

    // Le pregunta a la IA local. conversation = modo ".ia on" (con historial). Si la IA pide un comando, se ejecuta
    // con runSuggested; si conversa, se manda su respuesta.
    async function askAI(msgX, mX, question, conversation) {
      const t = makeT(null, lang, { bot: config.BOT_NAME });
      const say = (body) => sock.sendMessage(jid, { text: body }, { quoted: msgX });
      if (!String(question || '').trim()) return;
      const who = shared ? `${jid}|${senders[0]}` : jid;
      if (!ratelimit.allow(`${who}|ia`, config.AI.perMinute)) return say(t('ratelimit'));
      const target = mediaTarget(msgX, mX, quotedIdOf(mX));
      const typing = typeof sock.sendPresenceUpdate === 'function';
      if (typing) sock.sendPresenceUpdate('composing', jid).catch(() => {});
      let res;
      try {
        res = await assistant.ask({ jid, text: question, lang, list: commands.list, conversation, mediaType: target?.type });
      } catch (e) {
        console.error('IA:', e.message);
        if (conversation && !mayWarn(jid)) return; // no repetir el aviso en cada mensaje
        return say(t('ai.down'));
      } finally {
        if (typing) sock.sendPresenceUpdate('paused', jid).catch(() => {});
      }
      if (res.command) return runSuggested(res.command, res.args, target, msgX);
      return say(res.text);
    }

    // Ejecuta ".comando argumentos" sobre msg (el mensaje que trae el archivo, si hay uno)
    async function dispatch(msg, m, text) {
      // ".nombre argumentos"  (el nombre va hasta el primer espacio: ".salir" no activa ".s")
      const match = text.match(/^\.(\S+)(?:\s+([\s\S]*))?$/);
      if (!match) return;
      const cmd = commands.map.get(match[1].toLowerCase());
      // "doc" al principio o al final → el resultado llega como documento (sin la compresión de WhatsApp)
      const flag = cmd?.files ? docFlag(match[2] || '') : { args: match[2] || '', doc: false };
      const rawSend = (content) => sock.sendMessage(jid, content, { quoted: msg });
      let ctx = null;
      const send = (content) => rawSend(flag.doc ? asDocument(content, ctx?.docName || cmd.name) : content);

      // En esos otros chats, la extensión decide quién puede usar qué
      if (shared) {
        let g = null;
        try { g = ext.gate({ jid, msg, cmd, senders, isOwner, chats: chatStore }); } catch {}
        if (!g || !g.allow) return;
        isOwner = Boolean(g.isOwner);
      }

      if (!cmd) {
        // Comando que no existe: si el bot está activo y se parece a uno real, se sugiere (solo en privado, para no molestar)
        if (!shared && chatStore.isActive(jid)) {
          const guess = suggest(match[1], commands.map);
          if (guess) await send({ text: makeT(null, lang, { bot: config.BOT_NAME })('didyoumean', { typed: match[1], suggest: guess }) });
        }
        return;
      }
      if (!cmd.always && !chatStore.isActive(jid)) return; // apagado en este chat: ignora todo
      const args = flag.args.trim();
      const t = makeT(cmd, lang, { bot: config.BOT_NAME });

      // Trabajos largos: van a la cola (máx MAX_PARALLEL_JOBS a la vez). Si hay que esperar, avisa el puesto
      // en la fila y va editando ese mismo mensaje ("⏳ puesto 2" → "puesto 1" → "▶️ tu turno").
      let holding = 0;
      const tracked = async (fn) => {
        if (holding) return fn(); // ya tiene su lugar (un trabajo dentro de otro)
        let notice = null;
        const edit = async (text) => {
          const sent = await notice;
          if (sent?.key) await sock.sendMessage(jid, { text, edit: sent.key }).catch(() => {});
        };
        holding++;
        try {
          return await jobs.run(fn, {
            onQueued: (pos) => { notice = rawSend({ text: t('queue.wait', { pos }) }).catch(() => null); },
            onMove: (pos) => edit(t('queue.wait', { pos })),
            onStart: () => edit(t('queue.start')),
          });
        } finally { holding--; }
      };

      ctx = {
        sock, jid, msg, m, text, args, config, baileys, logger: log, lang,
        senders, // posibles identificadores del que escribe
        shared, isOwner, ext,
        chats: chatStore,
        commands: commands.list,
        t,   // ctx.t('clave', { var: valor }) → texto en el idioma del chat
        asDocument: flag.doc, // pidió el resultado como documento ("doc"); ctx.send ya lo convierte solo
        docName: null,        // nombre del archivo cuando va como documento (sin extensión); si no, el del comando
        helpText: () => buildHelp(commands.list, lang, config),
        send,
        reply: (t) => send({ text: t }),
        react: (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: msg.key } }),
        download: (target) =>
          baileys.downloadMediaMessage(target, 'buffer', {}, { logger: log, reuploadRequest: sock.updateMediaMessage }),
        tracked,
        stats,
        // IA local: ctx.ai.ask('pregunta') responde (o ejecuta el comando que pida, ya validado). Lo usa .ia
        // ctx.ai.complete(sistema, texto, { timeoutMs }) → texto de la IA, o null si está apagada, falla, tarda
        // o se pasó del límite por minuto (para que el comando use su respuesta de siempre, sin mostrar error)
        ai: {
          ask: (question) => askAI(msg, m, question, false),
          complete: (system, prompt, opts) => completeAI(system, prompt, opts),
        },
      };

      // Ayuda de cada comando: ".s ayuda" / ".s help"
      const help = lookup(cmd, lang, 'help');
      if (help && /^(ayuda|help|\?)$/i.test(args)) return ctx.reply(ctx.t('help'));

      // Los comandos pesados (marcados con heavy: true) tienen un límite por minuto
      if (cmd.heavy && !ratelimit.allow(shared ? `${jid}|${senders[0]}` : jid, config.RATE_LIMIT_PER_MIN)) return ctx.reply(ctx.t('ratelimit'));

      try {
        await cmd.run(ctx);
      } catch (e) {
        console.error(`Error en .${cmd.name}:`, e.message);
        const msgText = e.i18n ? ctx.t(e.i18n, e.vars) : e.friendly || ctx.t('oops', { cmd: cmd.name });
        await ctx.reply(msgText).catch(() => {});
      }
    }
  };
}

// contextInfo de un mensaje (respuestas, citas) y el id del mensaje citado
const contextOf = (m) => m?.extendedTextMessage?.contextInfo || m?.videoMessage?.contextInfo
  || m?.imageMessage?.contextInfo || m?.audioMessage?.contextInfo || m?.stickerMessage?.contextInfo || null;
const quotedIdOf = (m) => contextOf(m)?.stanzaId || null;

// "56912345678:12@s.whatsapp.net" → "56912345678@s.whatsapp.net" (sin el número de dispositivo)
const bareJid = (j) => (j ? `${String(j).split('@')[0].split(':')[0]}@${String(j).split('@')[1] || ''}` : null);

// ¿Es el chat del bot consigo mismo? (el número del bot o su @lid)
function isSelfChat(sock, msg) {
  const mine = [sock.user?.id, sock.user?.lid].map(bareJid).filter(Boolean);
  return [msg.key.remoteJid, msg.key.remoteJidAlt].map(bareJid).some((j) => j && mine.includes(j));
}

// Mensajes que mandó el propio bot, para no responderse nunca a sí mismo.
// El id se elige ANTES de enviar: Baileys avisa del mensaje propio antes de que sendMessage termine.
function ownMessages(baileys) {
  const ids = new Set();
  const add = (id) => {
    ids.add(id);
    if (ids.size > 2000) ids.delete(ids.values().next().value); // solo los últimos
    return id;
  };
  const newId = (sock) => (typeof baileys?.generateMessageIDV2 === 'function'
    ? baileys.generateMessageIDV2(sock.user?.id)
    : `3EB0${crypto.randomBytes(9).toString('hex').toUpperCase()}`);
  const wrap = (sock) => {
    const s = Object.create(sock);
    s.sendMessage = (jid, content, opts = {}) => sock.sendMessage(jid, content, { ...opts, messageId: add(opts.messageId || newId(sock)) });
    s.relayMessage = (jid, message, opts = {}) => {
      if (opts.messageId) add(opts.messageId);
      return sock.relayMessage(jid, message, opts);
    };
    return s;
  };
  return { has: (id) => Boolean(id) && ids.has(id), wrap };
}

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => rl.question(q, (a) => { rl.close(); res(a.trim()); }));
}

let pairingRequested = false;
let useQr = false;
let savedNumber = '';
let handler;
let currentSock = null;

async function startBot() {
  const baileys = await loadBaileys();
  handler = handler || createHandler({ baileys });
  const { state, saveCreds } = await baileys.useMultiFileAuthState(path.join(__dirname, '..', 'auth'));

  // Se pregunta ANTES de conectar, para no perder el primer aviso de WhatsApp
  let pairNumber = null;
  // ¿Ya hay sesión? "registered" solo queda en true al vincular con código; al vincular con QR
  // queda en false aunque la sesión sea válida, por eso también se mira "me" (la cuenta ya vinculada).
  const loggedIn = Boolean(state.creds.registered || state.creds.me?.id);
  // En segundo plano (pm2, sin consola) nadie puede escribir el número: se usa BOT_NUMBER o el QR en los logs
  const interactive = Boolean(process.stdin.isTTY);
  if (!loggedIn && !pairingRequested && !useQr && !interactive && !process.env.BOT_NUMBER && !savedNumber) {
    console.log('⚠️ El bot no está vinculado y está corriendo en segundo plano. Ciérralo (detener.bat) y abre vincular.bat.');
    useQr = true;
  }
  if (!loggedIn && !pairingRequested && !useQr) {
    pairNumber = savedNumber || (process.env.BOT_NUMBER || await ask(
      '\n📱 Número del WhatsApp del bot con código de país (ej: 56912345678)\n   (deja vacío para usar QR): '
    )).replace(/\D/g, '');
    if (!pairNumber) useQr = true;
    savedNumber = pairNumber;
    if (pairNumber) console.log('⏳ Conectando con WhatsApp para pedir el código...');
  }
  const { version } = await baileys.fetchLatestBaileysVersion();

  const sock = baileys.makeWASocket({
    version,
    auth: state,
    logger,
    browser: baileys.Browsers.ubuntu('Chrome'), // el código de vinculación exige un navegador reconocido
    syncFullHistory: false,
  });

  sock.ev.on('creds.update', saveCreds);

  // Se pide el código cuando el socket ya está listo (cuando llegaría el QR)
  async function requestCode() {
    pairingRequested = true;
    try {
      const code = await sock.requestPairingCode(pairNumber);
      console.log(`\n🔑 Tu código: ${code.match(/.{1,4}/g).join('-')}`);
      console.log('En WhatsApp: Dispositivos vinculados > Vincular dispositivo > "Vincular con número de teléfono" y escribe el código.\n');
    } catch (e) {
      console.log(`\n⚠️ WhatsApp rechazó el código (${e.message}). Revisa el número o espera unos minutos.`);
      console.log('   Mientras, puedes vincular con este QR desde otra pantalla:');
      useQr = true;
      pairingRequested = false;
    }
  }

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr && pairNumber && !pairingRequested && !useQr) {
      requestCode();
      return;
    }
    if (qr && !pairingRequested) {
      console.log('\nEscanea este QR en WhatsApp > Dispositivos vinculados > Vincular dispositivo:\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      currentSock = sock;
      // Los recordatorios guardan el texto ya listo en el idioma del chat
      reminders.start(() => currentSock, (r) => r.text);
    }
    if (connection === 'open') console.log('✅ Bot conectado. En un chat privado escribe ".akx on" para activarlo.');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === baileys.DisconnectReason.loggedOut) {
        console.log('❌ Sesión cerrada. Borra la carpeta "auth" y vuelve a vincular.');
      } else {
        console.log('🔄 Reconectando...');
        startBot();
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        await handler(sock, msg);
      } catch (e) {
        console.error('Error:', e.message);
      }
    }
  });
}

module.exports = { startBot, createHandler, loadBaileys };
