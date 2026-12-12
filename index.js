// AKX StickerBot — manda un video con ".s" y te devuelve el sticker
// Baileys 7 es ESM, se carga con import()
let prepareWAMessageMedia, generateWAMessageFromContent, Browsers, makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion;
async function loadBaileys() {
  if (makeWASocket) return;
  const B = await import('@whiskeysockets/baileys');
  makeWASocket = B.default?.default || B.default || B.makeWASocket;
  ({ prepareWAMessageMedia, generateWAMessageFromContent, Browsers, useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion } = B);
}
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const readline = require('readline');
const { convert } = require('./converter');
const { addStickerMetadata } = require('./exif');
const { downloadTikTok, extractUrl, findYtDlp } = require('./tiktok');
const updater = require('./updater');

// Trabajos en curso (para no reiniciar el bot a mitad de un sticker)
let activeJobs = 0;
async function tracked(fn) {
  activeJobs++;
  try { return await fn(); } finally { activeJobs--; }
}
const fs = require('fs');
const path = require('path');

// ---- Chats activados con ".akx on" (se guardan para que sobrevivan reinicios) ----
const DATA_DIR = path.join(__dirname, 'data');
const CHATS_FILE = path.join(DATA_DIR, 'chats.json');
let activeChats = new Set();
try { activeChats = new Set(JSON.parse(fs.readFileSync(CHATS_FILE, 'utf8'))); } catch {}
function saveChats() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CHATS_FILE, JSON.stringify([...activeChats], null, 2));
}

// Solo chats privados. Grupos, comunidades, canales, estados y listas de difusión quedan fuera.
function isPrivateChat(jid) {
  return typeof jid === 'string' && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'));
}

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => rl.question(q, (a) => { rl.close(); res(a.trim()); }));
}

let pairingRequested = false;
let useQr = false;
let savedNumber = '';

const logger = pino({ level: 'silent' });
const PREFIX = '.s';
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const STICKER_AUTHOR = 'AKX & CLD';   // autor que aparece en todos los stickers
const DEFAULT_NAME = 'AKX StickerBot';       // nombre si no escribes uno

const HELP = `*AKX StickerBot* 🎬➡️🏷️
_Apágalo con *.akx off*_

Manda un video (o responde a uno) con:

• *.s* → sticker recortado al centro
• *.s fit* → video entero con bordes
• *.s 3* → empieza en el segundo 3
• *.s 3-8* → del segundo 3 al 8 (máx 10 s; por defecto 5 s)
  _Mientras más corto, más FPS_
• *.s hd* → más fluido (más pesado, puede no verse en algunos celulares)
• *.s mudo* → sticker sin sonido
• *.s mp4* → además te mando el MP4 512×512
• *.s Gato bailando* → le pone nombre al sticker
• *.s hd 0-8 Gato bailando* → todo combinado
  _El nombre va al final, después de las opciones_

*TikTok:*
• *.tt <link>* → descarga el video
• *.tt <link> s* → lo convierte en sticker con sonido
  _(acepta las mismas opciones: .tt <link> s hd 0-8 Nombre)_

Te devuelvo el sticker con sonido 🔊 (toca el sticker para escucharlo)\nAutor: ${STICKER_AUTHOR}`;

// Saca el contenido real del mensaje (efímeros, ver una vez, etc.)
function unwrap(message) {
  let m = message;
  for (let i = 0; i < 5 && m; i++) {
    const inner =
      m.ephemeralMessage?.message ||
      m.viewOnceMessage?.message ||
      m.viewOnceMessageV2?.message ||
      m.documentWithCaptionMessage?.message;
    if (!inner) break;
    m = inner;
  }
  return m;
}

function getText(m) {
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.videoMessage?.caption ||
    m?.imageMessage?.caption ||
    ''
  ).trim();
}

// ".s hd 3-8 Gato bailando" -> { mode, start, duration, hd, name }
// Las opciones van primero; desde la primera palabra que no es opción, todo es el nombre.
function parseArgs(text) {
  const parts = text.slice(PREFIX.length).trim().split(/\s+/).filter(Boolean);
  const opts = { mode: 'crop', start: 0, duration: 5, name: '' };
  let i = 0;
  for (; i < parts.length; i++) {
    const p = parts[i].toLowerCase();
    if (p === 'fit' || p === 'entero') opts.mode = 'fit';
    else if (p === 'crop') opts.mode = 'crop';
    else if (p === 'mudo' || p === 'mute') opts.mute = true;
    else if (p === 'mp4') opts.wantMp4 = true;
    else if (p === 'hd') opts.hd = true;
    else if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(p)) {
      const [a, b] = p.split('-').map(Number);
      opts.start = a;
      opts.duration = Math.min(Math.max(b - a, 1), 10);
    } else if (/^\d+(\.\d+)?$/.test(p)) {
      opts.start = Number(p);
    } else break;
  }
  opts.name = parts.slice(i).join(' ').slice(0, 60);
  return opts;
}

async function start() {
  await loadBaileys();
  const { state, saveCreds } = await useMultiFileAuthState('auth');

  // Se pregunta ANTES de conectar, para no perder el primer aviso de WhatsApp
  let pairNumber = null;
  if (!state.creds.registered && !pairingRequested && !useQr) {
    pairNumber = savedNumber || (process.env.BOT_NUMBER || await ask(
      '\n📱 Número del WhatsApp del bot con código de país (ej: 56912345678)\n   (deja vacío para usar QR): '
    )).replace(/\D/g, '');
    if (!pairNumber) useQr = true;
    savedNumber = pairNumber;
    if (pairNumber) console.log('⏳ Conectando con WhatsApp para pedir el código...');
  }
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: Browsers.ubuntu('Chrome'), // el código de vinculación exige un navegador reconocido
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
    if (connection === 'open') console.log('✅ Bot conectado. En un chat privado escribe ".akx on" para activarlo.');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.log('❌ Sesión cerrada. Borra la carpeta "auth" y vuelve a escanear el QR.');
      } else {
        console.log('🔄 Reconectando...');
        start();
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        await handle(sock, msg);
      } catch (e) {
        console.error('Error:', e.message);
        await sock.sendMessage(msg.key.remoteJid, { text: '⚠️ No pude convertir ese video. Prueba con otro o más corto.' }, { quoted: msg });
      }
    }
  });
}

// Convierte un video (buffer) en sticker y lo envía según las opciones
async function makeSticker(sock, jid, msg, buffer, opts) {
  return tracked(() => makeStickerInner(sock, jid, msg, buffer, opts));
}
async function makeStickerInner(sock, jid, msg, buffer, opts) {
  const result = await convert(buffer, opts);
  const { ogg, mp4, seconds } = result;
  const webp = addStickerMetadata(result.webp, { name: opts.name || DEFAULT_NAME, publisher: STICKER_AUTHOR });

  if (ogg && !opts.mute) {
    await sendSoundSticker(sock, jid, webp, ogg, seconds, msg);
  } else {
    await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
    if (!ogg && !opts.mute) {
      await sock.sendMessage(jid, { text: '🔇 Ese video no tiene audio, te lo mandé sin sonido.' }, { quoted: msg });
    }
  }

  if (mp4) {
    await sock.sendMessage(
      jid,
      { document: mp4, mimetype: 'video/mp4', fileName: 'sticker_con_sonido.mp4' },
      { quoted: msg }
    );
  }
}

// .tt <link> [s [opciones] [nombre]]  → descarga el video de TikTok (o lo convierte en sticker)
async function handleTikTok(sock, jid, msg, m, text) {
  // El link puede venir en el mensaje o en el mensaje citado
  let url = extractUrl(text);
  if (!url) {
    const q = unwrap(m.extendedTextMessage?.contextInfo?.quotedMessage);
    url = extractUrl(q?.conversation || q?.extendedTextMessage?.text || '');
  }
  if (!url) {
    return sock.sendMessage(jid, { text: 'Manda un link de TikTok:\n• *.tt <link>* → te mando el video\n• *.tt <link> s* → lo convierto en sticker con sonido\n_También puedes responder a un mensaje que tenga el link._' }, { quoted: msg });
  }

  await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });
  try {
    const buffer = await tracked(() => downloadTikTok(url));
    // Lo que va después del link: "s [opciones] [nombre]"
    const rest = text.slice(text.indexOf(url) + url.length).trim();
    const [first, ...others] = rest.split(/\s+/).filter(Boolean);
    if (first && ['s', 'sticker'].includes(first.toLowerCase())) {
      await makeSticker(sock, jid, msg, buffer, parseArgs(`${PREFIX} ${others.join(' ')}`));
    } else {
      await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4', caption: '🎵 Descargado con AKX StickerBot' }, { quoted: msg });
    }
    await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
  } catch (e) {
    console.error('TikTok:', e.message);
    await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
    await sock.sendMessage(jid, { text: e.friendly || '⚠️ No pude descargar ese video.' }, { quoted: msg });
  }
}

async function handle(sock, msg) {
  if (!msg.message) return;
  const jid = msg.key.remoteJid;
  if (!isPrivateChat(jid)) return; // NUNCA en grupos ni similares

  const m = unwrap(msg.message);
  const text = getText(m);
  const lower = text.toLowerCase();

  // Encender / apagar el bot en este chat
  if (lower === '.akx on') {
    activeChats.add(jid);
    saveChats();
    return sock.sendMessage(jid, { text: `✅ *AKX StickerBot activado* en este chat.\nManda un video con *.s* o escribe *.s ayuda*.` }, { quoted: msg });
  }
  if (lower === '.akx off') {
    activeChats.delete(jid);
    saveChats();
    return sock.sendMessage(jid, { text: '💤 AKX StickerBot desactivado en este chat. Para volver: *.akx on*' }, { quoted: msg });
  }

  if (!activeChats.has(jid)) return; // apagado en este chat: ignora todo
  if (lower === '.tt' || lower.startsWith('.tt ')) return handleTikTok(sock, jid, msg, m, text);
  if (lower !== PREFIX && !lower.startsWith(PREFIX + ' ')) return; // solo ".s" exacto, no ".salir" etc.
  if (lower === '.s help' || lower === '.s ayuda') {
    return sock.sendMessage(jid, { text: HELP }, { quoted: msg });
  }

  // ¿El video viene en el mismo mensaje o en el citado?
  let target = null;
  if (m.videoMessage) {
    target = msg;
  } else {
    const ctx = m.extendedTextMessage?.contextInfo;
    const quoted = unwrap(ctx?.quotedMessage);
    if (quoted?.videoMessage) {
      target = {
        key: { remoteJid: jid, id: ctx.stanzaId, participant: ctx.participant },
        message: quoted,
      };
    }
  }

  if (!target) {
    return sock.sendMessage(jid, { text: HELP }, { quoted: msg });
  }

  const size = Number(unwrap(target.message).videoMessage.fileLength || 0);
  if (size > MAX_VIDEO_BYTES) {
    return sock.sendMessage(jid, { text: '⚠️ El video es muy pesado (máx 50 MB).' }, { quoted: msg });
  }

  await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });

  const buffer = await downloadMediaMessage(
    target,
    'buffer',
    {},
    { logger, reuploadRequest: sock.updateMediaMessage }
  );

  await makeSticker(sock, jid, msg, buffer, parseArgs(text));

  await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
}

// Sticker con sonido: un stickerMessage normal con el audio (Ogg/Opus) dentro, en su campo audioMessage
async function sendSoundSticker(sock, jid, webp, ogg, seconds, quoted) {
  const upload = { upload: sock.waUploadToServer, logger };
  const { stickerMessage } = await prepareWAMessageMedia({ sticker: webp, isAnimated: true }, upload);
  const { audioMessage } = await prepareWAMessageMedia(
    { audio: ogg, mimetype: 'audio/ogg; codecs=opus', seconds: Math.ceil(seconds), ptt: false },
    upload
  );
  stickerMessage.audioMessage = audioMessage;

  const m = generateWAMessageFromContent(jid, { stickerMessage }, { userJid: sock.user.id, quoted });
  await sock.relayMessage(jid, m.message, { messageId: m.key.id });
}

// Si el bot se actualizó: reinicia (solo si lo lanzó launcher.js) cuando no haya trabajos en curso
async function applyRestart() {
  if (!process.env.AKX_LAUNCHER) {
    console.log('ℹ️  Hay una versión nueva del bot. Reinicia (Ctrl+C y volver a iniciar) para usarla.');
    return;
  }
  while (activeJobs > 0) await new Promise((r) => setTimeout(r, 3000));
  process.exit(42);
}

async function main() {
  if (updater.enabled()) {
    console.log('🔎 Buscando actualizaciones...');
    try {
      const r = await updater.checkAll(findYtDlp);
      if (r.restart) return applyRestart();
    } catch (e) {
      console.log('ℹ️  No pude buscar actualizaciones:', e.message);
    }
    setInterval(async () => {
      try {
        const r = await updater.checkAll(findYtDlp);
        if (r.restart) applyRestart();
      } catch {}
    }, updater.CHECK_EVERY_MS).unref();
  }
  start();
}

main();
