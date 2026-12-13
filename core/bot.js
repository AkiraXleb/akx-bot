// Conexión con WhatsApp y enrutador de mensajes → comandos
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
const { unwrap, getText } = require('./messages');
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

  return async function handle(sock, msg) {
    if (!msg.message) return;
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
    if (!text.startsWith('.')) return;

    // ".nombre argumentos"  (el nombre va hasta el primer espacio: ".salir" no activa ".s")
    const match = text.match(/^\.(\S+)(?:\s+([\s\S]*))?$/);
    if (!match) return;
    const lang = langOf(jid);
    const send = (content) => sock.sendMessage(jid, content, { quoted: msg });
    const cmd = commands.map.get(match[1].toLowerCase());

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
    const args = (match[2] || '').trim();

    const ctx = {
      sock, jid, msg, m, text, args, config, baileys, logger: log, lang,
      senders, // posibles identificadores del que escribe
      shared, isOwner, ext,
      chats: chatStore,
      commands: commands.list,
      t: makeT(cmd, lang, { bot: config.BOT_NAME }),   // ctx.t('clave', { var: valor }) → texto en el idioma del chat
      helpText: () => buildHelp(commands.list, lang, config),
      send,
      reply: (t) => send({ text: t }),
      react: (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: msg.key } }),
      download: (target) =>
        baileys.downloadMediaMessage(target, 'buffer', {}, { logger: log, reuploadRequest: sock.updateMediaMessage }),
      tracked: jobs.tracked,
      stats,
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
  };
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
