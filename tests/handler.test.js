// Prueba del enrutador y de los comandos con un WhatsApp simulado (no se conecta a nada).
// Ejecutar:  npm test
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createHandler, loadBaileys } = require('../core/bot');
const { loadCommands } = require('../core/commands');
const chats = require('../core/chats');

const PRIVATE = '56900000000@s.whatsapp.net';

function ffmpegBin() {
  try { const p = require('ffmpeg-static'); if (p && fs.existsSync(p)) return p; } catch {}
  return spawnSync('ffmpeg', ['-version']).status === 0 ? 'ffmpeg' : null;
}
const FF = ffmpegBin();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'akxtest-'));
const VIDEO = path.join(tmp, 'v.mp4');
if (FF) {
  spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=30', '-f', 'lavfi', '-i', 'sine=frequency=440',
    '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', VIDEO]);
}

// Almacén de chats en memoria (no escribe data/chats.json)
function memoryChats() {
  const on = new Set();
  return { isPrivateChat: chats.isPrivateChat, isActive: (j) => on.has(j), enable: (j) => on.add(j), disable: (j) => on.delete(j) };
}

async function setup(extra = {}) {
  const real = await loadBaileys();
  const baileys = { ...real, downloadMediaMessage: async () => fs.readFileSync(VIDEO) };
  const sent = [];
  const relayed = [];
  const sock = {
    user: { id: '999:1@s.whatsapp.net' },
    sendMessage: async (jid, content) => { sent.push({ jid, content }); },
    relayMessage: async (jid, message) => { relayed.push({ jid, message }); },
    waUploadToServer: async () => ({ mediaUrl: 'https://mmg.whatsapp.net/x', directPath: '/x' }),
  };
  const store = memoryChats();
  const handle = createHandler({ baileys, chatStore: store, commands: extra.commands || loadCommands() });
  const say = (text, { jid = PRIVATE, video = false, quotedText } = {}) => {
    const message = video
      ? { videoMessage: { caption: text, fileLength: 1000 } }
      : quotedText
        ? { extendedTextMessage: { text, contextInfo: { quotedMessage: { conversation: quotedText } } } }
        : { conversation: text };
    return handle(sock, { key: { remoteJid: jid, id: 'ID' + Math.random() }, message });
  };
  const texts = () => sent.map((s) => s.content.text).filter(Boolean);
  return { say, sent, relayed, texts, store };
}

test('carga los comandos de commands/', () => {
  const { map } = loadCommands();
  for (const n of ['akx', 's', 'tt']) assert.ok(map.has(n), `falta .${n}`);
});

test('NUNCA responde en grupos, comunidades, canales ni estados', async () => {
  const t = await setup();
  for (const jid of ['120363@g.us', 'status@broadcast', '123@newsletter', '123@broadcast']) {
    await t.say('.akx on', { jid });
    await t.say('.s', { jid, video: true });
  }
  assert.equal(t.sent.length, 0);
  assert.equal(t.relayed.length, 0);
});

test('apagado por defecto: ignora todo menos .akx', async () => {
  const t = await setup();
  await t.say('.s ayuda');
  await t.say('.tt https://vm.tiktok.com/x');
  assert.equal(t.sent.length, 0);
  await t.say('.akx on');
  assert.match(t.texts()[0], /activado/);
  assert.ok(t.store.isActive(PRIVATE));
});

test('.akx ayuda lista los comandos; .akx off apaga', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.akx ayuda');
  assert.match(t.texts().at(-1), /\.tt/);
  await t.say('.akx off');
  assert.ok(!t.store.isActive(PRIVATE));
  const n = t.sent.length;
  await t.say('.s ayuda');
  assert.equal(t.sent.length, n);
});

test('ignora comandos desconocidos y parecidos (.salir no activa .s)', async () => {
  const t = await setup();
  await t.say('.akx on');
  const n = t.sent.length;
  for (const x of ['.salir', '.xyz', '..s', 'hola .s', '.']) await t.say(x);
  assert.equal(t.sent.length, n);
});

test('.s ayuda muestra la ayuda del comando', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s ayuda');
  assert.match(t.texts().at(-1), /Stickers con sonido/);
});

test('.s sin video responde con la ayuda', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s');
  assert.match(t.texts().at(-1), /Manda un video/);
});

test('.s con video manda UN sticker con el audio adentro', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s hd 0-3 Gato bailando', { video: true });
  assert.equal(t.relayed.length, 1);
  const st = t.relayed[0].message.stickerMessage;
  assert.ok(st, 'debe ser un stickerMessage');
  assert.ok(st.audioMessage, 'debe llevar el audio dentro');
  assert.match(st.audioMessage.mimetype, /opus/);
});

test('.s mudo manda sticker normal sin audio', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s mudo', { video: true });
  assert.equal(t.relayed.length, 0);
  assert.ok(t.sent.some((s) => s.content.sticker));
});

const FAKE = path.join(tmp, 'fake-ytdlp.sh');
fs.writeFileSync(FAKE, `#!/bin/bash
[ "$1" = "--version" ] && { echo 2026.01.01; exit 0; }
[ "$1" = "--list-impersonate-targets" ] && { echo "Chrome-131  Macos-14  curl_cffi"; exit 0; }
out=""; prev=""; for a in "$@"; do [ "$prev" = "-o" ] && out="$a"; prev="$a"; done
cp "${VIDEO}" "\${out/%(ext)s/mp4}"
`, { mode: 0o755 });
const skipTT = (!FF && 'no hay ffmpeg') || (process.platform === 'win32' && 'prueba solo para Linux/Mac');

test('.tt rechaza links que no son de TikTok', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.tt https://evil.com/x');
  assert.match(t.texts().at(-1), /no es de TikTok/);
});

test('.tt <link> manda el video', { skip: skipTT }, async () => {
  process.env.YTDLP_PATH = FAKE;
  const t = await setup();
  await t.say('.akx on');
  await t.say('.tt https://vm.tiktok.com/ZMabc/');
  assert.ok(t.sent.some((s) => s.content.video), 'debe mandar el video');
});

test('.tt <link> s lo convierte en sticker con sonido; también con el link citado', { skip: skipTT }, async () => {
  process.env.YTDLP_PATH = FAKE;
  const t = await setup();
  await t.say('.akx on');
  await t.say('.tt https://vm.tiktok.com/ZMabc/ s 0-3 Nombre');
  assert.equal(t.relayed.length, 1);
  await t.say('.tt s', { quotedText: 'mira https://www.tiktok.com/@u/video/123' });
  assert.equal(t.relayed.length, 2);
});

test('si un comando falla, avisa sin romper el bot', async () => {
  const boom = { name: 'boom', summary: 'x', run: async () => { throw new Error('kaboom'); } };
  const t = await setup({ commands: { map: new Map([['boom', boom]]), list: [boom] } });
  await t.say('.boom');
  assert.equal(t.sent.length, 0); // apagado en este chat
  t.store.enable(PRIVATE);
  await t.say('.boom');
  assert.match(t.texts().at(-1), /Algo salió mal con \*\.boom\*/);
});
