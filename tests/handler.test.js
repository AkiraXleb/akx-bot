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

// Las pruebas nunca usan una IA real aunque config.local.json la active: solo withAI() la enciende (con un Ollama simulado)
require('../config').AI.enabled = false;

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
  const langs = {};
  const modes = {};
  return {
    isPrivateChat: chats.isPrivateChat,
    isActive: (j) => on.has(j), enable: (j) => on.add(j), disable: (j) => on.delete(j),
    getLang: (j) => langs[j] || null, setLang: (j, l) => { langs[j] = l; },
  };
}

async function setup(extra = {}) {
  require('../core/ratelimit').reset();
  require('../core/filemenu').reset();
  require('../core/aichat').reset();
  const real = await loadBaileys();
  const baileys = { ...real, downloadMediaMessage: async () => fs.readFileSync(extra.file || VIDEO) };
  const sent = [];
  const relayed = [];
  const sock = {
    user: { id: '999:1@s.whatsapp.net', lid: '777:1@lid' },
    sendMessage: async (jid, content, opts) => { sent.push({ jid, content, opts }); return { key: { remoteJid: jid, id: opts?.messageId || 'S' + sent.length } }; },
    relayMessage: async (jid, message, opts) => { relayed.push({ jid, message, opts }); },
    waUploadToServer: async () => ({ mediaUrl: 'https://mmg.whatsapp.net/x', directPath: '/x' }),
  };
  const store = memoryChats();
  const handle = createHandler({ baileys, chatStore: store, commands: extra.commands || loadCommands([path.join(__dirname, '..', 'commands')]), ext: extra.ext || {} });
  const say = (text, { jid = PRIVATE, video = false, quotedText, participant, participantAlt, remoteJidAlt, fromMe } = {}) => {
    const message = video
      ? { videoMessage: { caption: text, fileLength: 1000 } }
      : quotedText
        ? { extendedTextMessage: { text, contextInfo: { quotedMessage: { conversation: quotedText } } } }
        : { conversation: text };
    return handle(sock, { key: { remoteJid: jid, id: 'ID' + Math.random(), participant, participantAlt, remoteJidAlt, fromMe }, message });
  };
  // Manda un mensaje tal cual (por ejemplo un archivo sin comando)
  const raw = (message, key = {}) => handle(sock, { key: { remoteJid: PRIVATE, id: 'ID' + Math.random(), ...key }, message });
  const texts = () => sent.map((s) => s.content.text).filter(Boolean);
  return { say, raw, sent, relayed, texts, store };
}

test('carga los comandos de commands/', () => {
  const { map } = loadCommands();
  for (const n of ['akx', 'menu', 'lang', 's', 'tt', 'yt', 'ig', 'x', 'dl']) assert.ok(map.has(n), `falta .${n}`);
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
  assert.match(t.texts().at(-1), /Hacer un sticker/);
});

test('.s sin video responde con la ayuda', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s');
  assert.match(t.texts().at(-1), /Hacer un sticker/);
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

const FAKE = path.join(tmp, 'fake-ytdlp.cjs');
const MODE = path.join(tmp, 'mode.txt'); // el fake lee aquí cómo debe portarse (ok, private, big...)
const ARGS = path.join(tmp, 'args.txt');
fs.writeFileSync(FAKE, `
const fs = require('fs');
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('2026.01.01'); process.exit(0); }
if (args[0] === '--list-impersonate-targets') { console.log('Chrome-131 curl_cffi'); process.exit(0); }
const all = args.join(' ');
fs.appendFileSync(${JSON.stringify(ARGS)}, all + '\\n');
let mode = 'ok';
try { mode = fs.readFileSync(${JSON.stringify(MODE)}, 'utf8'); } catch {}
function fail(message) { console.error(message); process.exit(1); }
if (mode === 'private') fail('ERROR: [Instagram] This account is private');
if (mode === 'bot') fail("ERROR: Sign in to confirm you're not a bot");
if (mode === 'big720' && /height<=720|height<=480/.test(all)) fail('File is larger than max-filesize');
if (mode === 'old' && args.includes('--js-runtimes')) fail('no such option: --js-runtimes');
if (mode === '403' && (!all.includes('player_client=android') || all.includes('sdkless'))) fail('ERROR: unable to download video data: HTTP Error 403: Forbidden');
const out = args[args.indexOf('-o') + 1];
const title = args[args.indexOf('%(title).100s') + 1];
if (title) fs.writeFileSync(title, 'Mi video genial');
fs.copyFileSync(${JSON.stringify(VIDEO)}, out.replace('%(ext)s', args.includes('-x') ? 'mp3' : 'mp4'));
`);
function useFakeDownload() {
  require('../lib/downloader')._setCommand({ cmd: process.execPath, pre: [FAKE] });
}
const skipTT = !FF && 'no hay ffmpeg';

test('los links que no son de TikTok/YouTube/Instagram/X se rechazan', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.tt https://evil.com/x');
  await t.say('.yt https://evil.com/?u=youtube.com');
  await t.say('.dl https://notyoutube.com/watch?v=1');
  assert.equal(t.sent.filter((x) => x.content.text && /no es compatible/.test(x.content.text)).length, 3);
  assert.match(t.texts().at(-1), /no es compatible/);
});

test('.tt <link> manda el video', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, 'ok');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.tt https://vm.tiktok.com/ZMabc/');
  assert.ok(t.sent.some((s) => s.content.video), 'debe mandar el video');
});

test('.tt <link> s lo convierte en sticker con sonido; también con el link citado', { skip: skipTT }, async () => {
  useFakeDownload();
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

// ---------- idiomas, menú y descargas nuevas ----------

test('.menu muestra categorías en español por defecto y en inglés tras .lang en', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.menu');
  const es = t.texts().at(-1);
  assert.match(es, /DESCARGAS/);
  assert.match(es, /\*\.yt\*/);
  await t.say('.lang en');
  assert.match(t.texts().at(-1), /English/);
  await t.say('.menu');
  const en = t.texts().at(-1);
  assert.match(en, /DOWNLOADS/);
  assert.doesNotMatch(en, /DESCARGAS/);
  await t.say('.yt help');
  assert.match(t.texts().at(-1), /How do I use it/);
  await t.say('.lang es');
  await t.say('.yt ayuda');
  assert.match(t.texts().at(-1), /¿Cómo se usa\?/);
});

test('el idioma es por chat', async () => {
  const t = await setup();
  const OTHER = '56911111111@s.whatsapp.net';
  await t.say('.akx on'); await t.say('.akx on', { jid: OTHER });
  await t.say('.lang en');
  await t.say('.menu', { jid: OTHER });
  assert.match(t.sent.at(-1).content.text, /DESCARGAS/);
  await t.say('.menu');
  assert.match(t.sent.at(-1).content.text, /DOWNLOADS/);
});

test('.lang sin argumento dice el idioma actual; uno desconocido también', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.lang');
  assert.match(t.texts().at(-1), /Español/);
  await t.say('.lang klingon');
  assert.match(t.texts().at(-1), /Español/);
  await t.say('.idioma english');
  assert.match(t.texts().at(-1), /English/);
});

test('un error de tipeo sugiere el comando correcto (solo si el bot está activo)', async () => {
  const t = await setup();
  await t.say('.yy https://youtu.be/x');
  assert.equal(t.sent.length, 0);
  await t.say('.akx on');
  await t.say('.mnu');
  assert.match(t.texts().at(-1), /¿Quisiste decir \*\.menu\*\?/);
  await t.say('.lang en');
  await t.say('.instagrm');
  assert.match(t.texts().at(-1), /Did you mean \*\.instagram\*|Did you mean \*\.ig\*/);
});

test('platformOf y parseDlArgs', () => {
  const { platformOf } = require('../lib/downloader');
  const { parseDlArgs } = require('../lib/download-command');
  assert.equal(platformOf('https://youtu.be/abc'), 'youtube');
  assert.equal(platformOf('https://www.youtube.com/shorts/abc'), 'youtube');
  assert.equal(platformOf('https://music.youtube.com/watch?v=1'), 'youtube');
  assert.equal(platformOf('https://www.instagram.com/reel/abc/'), 'instagram');
  assert.equal(platformOf('https://x.com/u/status/1'), 'x');
  assert.equal(platformOf('https://twitter.com/u/status/1'), 'x');
  assert.equal(platformOf('https://vm.tiktok.com/abc'), 'tiktok');
  assert.equal(platformOf('https://evil.com/youtube.com'), null);
  assert.equal(platformOf('https://youtube.com.evil.com/x'), null);
  assert.equal(platformOf('ftp://youtube.com/x'), null);
  assert.deepEqual(parseDlArgs('mp3'), { audio: true, height: null, sticker: false, stickerArgs: '' });
  assert.equal(parseDlArgs('480p').height, 480);
  const st = parseDlArgs('s hd 0-8 Gato bailando');
  assert.equal(st.sticker, true);
  assert.equal(st.stickerArgs, 'hd 0-8 Gato bailando');
  assert.equal(parseDlArgs('mp3 s').audio, false); // sticker gana
});

for (const [cmd, link] of [
  ['yt', 'https://youtu.be/abc123'],
  ['ig', 'https://www.instagram.com/reel/Cabc/'],
  ['x', 'https://x.com/user/status/1234567890'],
  ['dl', 'https://www.tiktok.com/@u/video/1'],
]) {
  test(`.${cmd} <link> manda el video con su título`, { skip: skipTT }, async () => {
    useFakeDownload();
    fs.writeFileSync(MODE, 'ok');
    const t = await setup();
    await t.say('.akx on');
    await t.say(`.${cmd} ${link}`);
    const v = t.sent.find((s) => s.content.video);
    assert.ok(v, 'debe mandar el video');
    assert.match(v.content.caption, /Mi video genial/);
  });
}

test('.yt mp3 <link> manda solo el audio; responde a un mensaje con el link', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, 'ok');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.yt mp3 https://youtu.be/abc');
  assert.ok(t.sent.some((s) => s.content.audio && s.content.mimetype === 'audio/mpeg'));
  await t.say('.yt mp3', { quotedText: 'escucha esto https://youtu.be/xyz' });
  assert.equal(t.sent.filter((s) => s.content.audio).length, 2);
});

test('.yt <link> s → sticker con sonido; .ig <link> s también', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, 'ok');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.yt https://youtu.be/abc s 0-3 Mi sticker');
  await t.say('.ig https://www.instagram.com/reel/Cabc/ s');
  assert.equal(t.relayed.length, 2);
});

test('YouTube pesado: baja la calidad solo (720 → 480 → 360)', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, 'big720');
  fs.writeFileSync(ARGS, '');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.yt https://youtu.be/abc');
  assert.ok(t.sent.some((s) => s.content.video), 'termina mandando el video');
  const calls = fs.readFileSync(ARGS, 'utf8');
  assert.match(calls, /height<=720/);
  assert.match(calls, /height<=480/);
  assert.match(calls, /height<=360/);
  // si pides una calidad concreta no cambia sola
  fs.writeFileSync(ARGS, '');
  await t.say('.yt 480 https://youtu.be/abc');
  assert.match(t.texts().at(-1), /muy pesado/);
  assert.doesNotMatch(fs.readFileSync(ARGS, 'utf8'), /height<=360/);
});

test('la descarga comprueba el tamaño real del resultado antes de enviarlo', { skip: skipTT }, async () => {
  const config = require('../config');
  const old = config.MAX_DOWNLOAD_BYTES;
  useFakeDownload();
  fs.writeFileSync(MODE, 'ok');
  config.MAX_DOWNLOAD_BYTES = 1;
  try {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.yt 480 https://youtu.be/abc');
    assert.match(t.texts().at(-1), /muy pesado/);
    assert.ok(!t.sent.some((x) => x.content.video));
  } finally { config.MAX_DOWNLOAD_BYTES = old; }
});

test('los errores de descarga salen traducidos al idioma del chat', { skip: skipTT }, async () => {
  useFakeDownload();
  const t = await setup();
  await t.say('.akx on');
  fs.writeFileSync(MODE, 'private');
  await t.say('.ig https://www.instagram.com/reel/Cabc/');
  assert.match(t.texts().at(-1), /privado/);
  await t.say('.lang en');
  await t.say('.ig https://www.instagram.com/reel/Cabc/');
  assert.match(t.texts().at(-1), /private/);
  fs.writeFileSync(MODE, 'bot');
  await t.say('.yt https://youtu.be/abc');
  assert.match(t.texts().at(-1), /not a robot/);
  fs.writeFileSync(MODE, 'ok');
});

test('un comando sin link muestra su ayuda', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.ig');
  assert.match(t.texts().at(-1), /Instagram/);
});

// ---------- fotos, .img, .mp3, .qr, .ping, límites y lista de permitidos ----------

test('.s con una foto manda un sticker normal con nombre y autor', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const PNG = path.join(tmp, 'p.png');
  spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=300x200', '-frames:v', '1', PNG]);
  const real = await loadBaileys();
  const t = await setup();
  // mismo flujo pero el "download" devuelve la foto
  const baileys = { ...real, downloadMediaMessage: async () => fs.readFileSync(PNG) };
  const sent = [];
  const sock = { user: { id: '9:1@s.whatsapp.net' }, sendMessage: async (j, c) => { sent.push(c); } };
  const store = memoryChats(); store.enable(PRIVATE);
  const handle = createHandler({ baileys, chatStore: store });
  await handle(sock, { key: { remoteJid: PRIVATE, id: 'X1' }, message: { imageMessage: { caption: '.s fit Mi foto', fileLength: 100 } } });
  const st = sent.find((c) => c.sticker);
  assert.ok(st, 'debe mandar un sticker');
  assert.ok(st.sticker.length <= 100 * 1024, 'estático: máx 100 KB');
  assert.match(st.sticker.toString('latin1'), /Mi foto/);
  assert.match(st.sticker.toString('latin1'), /AKX & CLD/);
  void t;
});

test('.img convierte un sticker normal en PNG; avisa si no respondes a uno', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const WEBP = path.join(tmp, 's.webp');
  spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=512x512', '-frames:v', '1', WEBP]);
  const real = await loadBaileys();
  const baileys = { ...real, downloadMediaMessage: async () => fs.readFileSync(WEBP) };
  const sent = [];
  const sock = { user: { id: '9:1@s.whatsapp.net' }, sendMessage: async (j, c) => { sent.push(c); } };
  const store = memoryChats(); store.enable(PRIVATE);
  const handle = createHandler({ baileys, chatStore: store });
  const reply = (node) => ({ key: { remoteJid: PRIVATE, id: 'X' + Math.random() }, message: { extendedTextMessage: { text: '.img', contextInfo: { stanzaId: 'Q', quotedMessage: node } } } });
  await handle(sock, { key: { remoteJid: PRIVATE, id: 'Y' }, message: { conversation: '.img' } });
  assert.match(sent.at(-1).text, /Responde a un \*sticker\*/);
  await handle(sock, reply({ stickerMessage: { isAnimated: true } }));
  assert.match(sent.at(-1).text, /animado/);
  await handle(sock, reply({ stickerMessage: { isAnimated: false } }));
  const img = sent.find((c) => c.image);
  assert.ok(img && img.image.slice(1, 4).toString() === 'PNG', 'debe mandar un PNG');
});

test('.mp3 saca el audio de un video y del audio dentro de un sticker con sonido', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.mp3', { video: true });
  const a = t.sent.find((s) => s.content.audio);
  assert.ok(a && a.content.mimetype === 'audio/mpeg');
  assert.equal(a.content.audio.slice(0, 3).toString() === 'ID3' || a.content.audio[0] === 0xff, true, 'debe ser un MP3');
  await t.say('.mp3');
  assert.match(t.texts().at(-1), /Responde a un \*video\*/);
});

test('.qr genera un PNG', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.qr https://github.com');
  const img = t.sent.find((s) => s.content.image);
  assert.ok(img && img.content.image.slice(1, 4).toString() === 'PNG');
  await t.say('.qr');
  assert.match(t.texts().at(-1), /Escribe el texto/);
});

test('.ping responde con versión y estado, en el idioma del chat', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.ping');
  assert.match(t.texts().at(-1), /Pong[\s\S]*Versión/);
  await t.say('.lang en');
  await t.say('.status');
  assert.match(t.texts().at(-1), /Pong[\s\S]*Version/);
});

test('límite por minuto en comandos pesados (y .ping no cuenta)', async () => {
  const config = require('../config');
  const old = config.RATE_LIMIT_PER_MIN;
  config.RATE_LIMIT_PER_MIN = 3;
  try {
    const t = await setup();
    await t.say('.akx on');
    for (let i = 0; i < 3; i++) await t.say('.s');       // sin video: pide el video, pero cuenta
    assert.doesNotMatch(t.texts().at(-1), /muy rápido/);
    await t.say('.s');
    assert.match(t.texts().at(-1), /muy rápido/);
    await t.say('.ping');
    assert.match(t.texts().at(-1), /Pong/);
  } finally { config.RATE_LIMIT_PER_MIN = old; }
});

test('AKX_ALLOWED: solo los números de la lista pueden activar el bot', async () => {
  const config = require('../config');
  const old = config.ALLOWED_NUMBERS;
  config.ALLOWED_NUMBERS = ['56955555555'];
  try {
    const t = await setup();
    await t.say('.akx on');
    assert.match(t.texts().at(-1), /privado/);
    assert.ok(!t.store.isActive(PRIVATE));
    config.ALLOWED_NUMBERS = ['56900000000'];
    await t.say('.akx on');
    assert.ok(t.store.isActive(PRIVATE));
  } finally { config.ALLOWED_NUMBERS = old; }
});

test('el repo no contiene datos personales (números, correos)', () => {
  const files = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  for (const f of files) {
    if (/package-lock|\.(png|ttf|webp)$/.test(f)) continue;
    const body = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.doesNotMatch(body, /[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud)\./i, `correo en ${f}`);
    for (const n of body.match(/\b\d{10,13}\b/g) || []) {
      assert.ok(/^(569?12345678|56900000000|56911111111|56955555555|5491122334455|1234567890)$/.test(n), `número real en ${f}: ${n}`);
    }
  }
});

test('el menú trae una guía "empieza aquí" en cada idioma', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.ayuda');
  assert.match(t.texts().at(-1), /EMPIEZA AQUÍ[\s\S]*\.s[\s\S]*\.dl[\s\S]*\.yt mp3/);
  await t.say('.lang en');
  await t.say('.help');
  assert.match(t.texts().at(-1), /START HERE/);
});

test('parseArgs: posición del recorte (izq, der, arriba, abajo, x30, y70, centro)', () => {
  const { parseArgs } = require('../lib/stickers');
  assert.deepEqual([parseArgs('').px, parseArgs('').py], [0.5, 0.5]);
  assert.equal(parseArgs('izq').px, 0);
  assert.equal(parseArgs('derecha').px, 1);
  assert.equal(parseArgs('left').px, 0);
  assert.equal(parseArgs('arriba').py, 0);
  assert.equal(parseArgs('bottom').py, 1);
  assert.equal(parseArgs('x30').px, 0.3);
  assert.equal(parseArgs('y70').py, 0.7);
  assert.equal(parseArgs('x999').px, 1);
  const o = parseArgs('izq 2-6 hd Mi gato');
  assert.equal(o.px, 0); assert.equal(o.start, 2); assert.equal(o.hd, true); assert.equal(o.name, 'Mi gato');
  assert.equal(parseArgs('izq').mode, 'crop');
  assert.equal(parseArgs('Gato izq').name, 'Gato izq'); // una vez que empieza el nombre, todo es nombre
});

test('el recorte de verdad se queda con el lado pedido', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const { imageToStaticWebp } = require('../lib/converter');
  const WIDE = path.join(tmp, 'wide.png');
  // 800x400: mitad izquierda roja, mitad derecha azul
  spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=red:s=400x400', '-f', 'lavfi', '-i', 'color=blue:s=400x400',
    '-filter_complex', 'hstack', '-frames:v', '1', WIDE]);
  const centerPixel = async (opts) => {
    const webp = await imageToStaticWebp(fs.readFileSync(WIDE), opts);
    const f = path.join(tmp, 'c.webp'); fs.writeFileSync(f, webp);
    const r = spawnSync(FF, ['-loglevel', 'error', '-i', f, '-vf', 'crop=8:8:252:252,scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    return [...r.stdout.slice(0, 3)];
  };
  const left = await centerPixel({ px: 0, py: 0.5 });
  const right = await centerPixel({ px: 1, py: 0.5 });
  assert.ok(left[0] > 200 && left[2] < 60, `izq debería ser rojo: ${left}`);
  assert.ok(right[2] > 200 && right[0] < 60, `der debería ser azul: ${right}`);
});

// ---------- v1.3: efectos, meme, texto, voz, juegos, herramientas ----------

test('.s con efectos (rapido, reversa, boomerang, byn, circulo) manda sticker con sonido', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.s rapido reversa 0-2', { video: true });
  await t.say('.s boomerang byn circulo 0-2', { video: true });
  assert.equal(t.relayed.length, 2);
  for (const r of t.relayed) assert.ok(r.message.stickerMessage.audioMessage);
});

test('.meme sobre un video y .ttp / .attp', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.meme', { video: true });
  assert.match(t.texts().at(-1), /Falta el texto/);
  await t.say('.meme Cuando el profe | dice que no hay prueba', { video: true });
  assert.equal(t.relayed.length, 1);
  await t.say('.ttp Hola a todos');
  await t.say('.attp Feliz cumple');
  assert.equal(t.sent.filter((s) => s.content.sticker).length, 2);
  await t.say('.ttp');
  assert.match(t.texts().at(-1), /Escribe el texto/);
});

test('.efecto y sus atajos devuelven una nota de voz', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.efecto robot', { video: true });
  await t.say('.ardilla', { video: true });
  const notes = t.sent.filter((s) => s.content.audio && s.content.ptt);
  assert.equal(notes.length, 2);
  await t.say('.efecto', { video: true });
  assert.match(t.texts().at(-1), /Qué efecto/);
  await t.say('.efecto robot');
  assert.match(t.texts().at(-1), /Responde a una/);
});

test('juegos: .dado .moneda .elige .bola .ppt', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.dado'); assert.match(t.texts().at(-1), /Salió: \*[1-6]\*/);
  await t.say('.dado 20'); assert.match(t.texts().at(-1), /Salió: \*\d+\*/);
  await t.say('.moneda'); assert.match(t.texts().at(-1), /Cara|Sello/);
  await t.say('.elige pizza | sushi'); assert.match(t.texts().at(-1), /pizza|sushi/);
  await t.say('.elige dormir o estudiar'); assert.match(t.texts().at(-1), /dormir|estudiar/);
  await t.say('.bola ¿apruebo?'); assert.match(t.texts().at(-1), /🎱/);
  await t.say('.ppt piedra'); assert.match(t.texts().at(-1), /Ganaste|Gané|Empate/);
  await t.say('.ppt banana'); assert.match(t.texts().at(-1), /piedra, papel o tijera/i);
});

test('.encuesta manda una encuesta de WhatsApp', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.encuesta ¿Qué comemos? | Pizza | Sushi');
  const poll = t.sent.find((s) => s.content.poll);
  assert.deepEqual(poll.content.poll, { name: '¿Qué comemos?', values: ['Pizza', 'Sushi'], selectableCount: 1 });
  await t.say('.encuesta solo pregunta');
  assert.match(t.texts().at(-1), /opciones/);
});

test('.calc calcula sin eval y rechaza cosas raras', async () => {
  const { calculate } = require('../commands/calc');
  assert.equal(calculate('2+2*3'), 8);
  assert.equal(calculate('(100-15)/5'), 17);
  assert.equal(calculate('2^10'), 1024);
  assert.equal(calculate('-3+5'), 2);
  assert.equal(calculate('10 x 3'), 30);
  assert.equal(calculate('7,5*2'), 15);
  assert.equal(calculate('1/0'), null);
  assert.equal(calculate('process.exit()'), null);
  assert.equal(calculate('2+'), null);
  const t = await setup();
  await t.say('.akx on');
  await t.say('.calc 15*4+20');
  assert.match(t.texts().at(-1), /= \*80\*/);
});

test('.recuerda guarda, lista, borra y el aviso sale en el idioma del chat', async () => {
  const reminders = require('../core/reminders');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.recuerda 30m sacar la ropa');
  assert.match(t.texts().at(-1), /te aviso en \*30 min\*/);
  await t.say('.recuerda lista');
  assert.match(t.texts().at(-1), /1\. _sacar la ropa_/);
  const mine = reminders.ofChat(PRIVATE);
  assert.match(mine[0].text, /Recordatorio:\* sacar la ropa/);
  await t.say('.recuerda borrar 1');
  assert.match(t.texts().at(-1), /Borrado/);
  await t.say('.recuerda mañana algo');
  assert.match(t.texts().at(-1), /Recordatorios ⏰/);
  assert.equal(reminders.ofChat(PRIVATE).length, 0);
});

test('.clima y .cambio con internet simulado', async () => {
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    const json = (o) => ({ ok: true, json: async () => o });
    if (url.includes('geocoding')) return json({ results: [{ name: 'Santiago', admin1: 'Región Metropolitana', country: 'Chile', latitude: -33.4, longitude: -70.6 }] });
    if (url.includes('forecast')) return json({
      current: { temperature_2m: 28.4, apparent_temperature: 27, relative_humidity_2m: 30, wind_speed_10m: 12, weather_code: 0 },
      daily: { time: ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'], weather_code: [0, 2, 61, 3], temperature_2m_max: [30, 29, 22, 25], temperature_2m_min: [14, 13, 11, 12], precipitation_probability_max: [0, 5, 70, 10] },
    });
    if (url.includes('er-api')) return json({ result: 'success', rates: { USD: 1, CLP: 950, EUR: 0.9 } });
    throw new Error('url inesperada ' + url);
  };
  try {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.clima Santiago');
    assert.match(t.texts().at(-1), /Santiago[\s\S]*28°C[\s\S]*Lluvia/);
    await t.say('.cambio 100 usd clp');
    assert.match(t.texts().at(-1), /100 USD = \*95\.000 CLP\*/);
    await t.say('.dolar');
    assert.match(t.texts().at(-1), /1 USD = \*950 CLP\*/);
    await t.say('.cambio 10 xyz clp');
    assert.match(t.texts().at(-1), /No conozco la moneda "XYZ"/);
    global.fetch = async () => { throw new Error('sin red'); };
    await t.say('.clima Lima');
    assert.match(t.texts().at(-1), /No pude consultar/);
  } finally {
    global.fetch = realFetch;
  }
});

test('.stats responde aunque no haya datos; .menu tiene todas las categorías', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.stats');
  assert.match(t.texts().at(-1), /Stickers: \*\d+\*/);
  await t.say('.menu');
  const m = t.texts().at(-1);
  for (const c of ['STICKERS', 'DESCARGAS', 'AUDIO', 'DIVERSIÓN', 'HERRAMIENTAS', 'BOT']) assert.match(m, new RegExp(c));
});

test('todos los comandos tienen resumen en español e inglés', () => {
  const { list } = loadCommands();
  for (const c of list) {
    assert.ok(c.i18n?.es?.summary, `.${c.name} sin resumen en español`);
    assert.ok(c.i18n?.en?.summary, `.${c.name} sin resumen en inglés`);
  }
});

test('YouTube pasa a yt-dlp el motor de JavaScript (Node) y reintenta sin él si yt-dlp es viejo', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, 'old');
  fs.writeFileSync(ARGS, '');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.yt https://youtu.be/abc');
  const calls = fs.readFileSync(ARGS, 'utf8').trim().split('\n');
  assert.match(calls[0], /--js-runtimes node:.+ --remote-components ejs:github/);
  assert.doesNotMatch(calls.at(-1), /--js-runtimes/);
  assert.ok(t.sent.some((s) => s.content.video));
  fs.writeFileSync(MODE, 'ok');
});

test('fotos: .s byn circulo y .meme usan todas las opciones (antes solo el recorte)', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const { makeImageSticker } = require('../lib/stickers');
  const PNG = path.join(tmp, 'foto.png');
  spawnSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=red:s=400x300', '-frames:v', '1', PNG]);
  const sent = [];
  const ctx = { config: require('../config'), send: async (c) => sent.push(c), tracked: (fn) => fn(), jid: PRIVATE };
  await makeImageSticker(ctx, fs.readFileSync(PNG), { mode: 'crop', circle: true, gray: true, px: 0.5, py: 0.5 });
  const f = path.join(tmp, 'circ.webp'); fs.writeFileSync(f, sent[0].sticker);
  const px = (x, y) => [...spawnSync(FF, ['-loglevel', 'error', '-i', f, '-vf', `crop=4:4:${x}:${y},scale=1:1,format=rgba`, '-f', 'rawvideo', '-']).stdout];
  assert.equal(px(2, 2)[3], 0, 'la esquina debe ser transparente (círculo)');
  const c = px(254, 254);
  assert.ok(c[3] > 200 && Math.abs(c[0] - c[1]) < 10, `el centro debe verse y ser gris: ${c}`);
});

// ---------- solo chats privados (salvo extensión privada) ----------
const OTHER_CHAT = '120363000000000000@g.us';

test('sin extensión privada, solo responde en chats privados', async () => {
  const t = await setup();
  await t.say('.akx on', { jid: OTHER_CHAT, participant: '56955555555@s.whatsapp.net' });
  await t.say('.akx on', { jid: OTHER_CHAT, participant: '1@lid', fromMe: true });
  await t.say('.dado', { jid: OTHER_CHAT, participant: '56911111111@s.whatsapp.net' });
  assert.equal(t.sent.length, 0);
  assert.ok(!t.store.isActive(OTHER_CHAT));
});

test('una extensión privada puede aceptar otros chats y su gate decide; lo que no acepta sigue fuera', async () => {
  const seen = [];
  const ext = {
    onMessage: (i) => seen.push(i.shared),
    accepts: (jid) => jid === OTHER_CHAT,
    gate: ({ cmd, senders }) => ({ allow: senders.includes('boss@s.whatsapp.net') || (cmd && cmd.name === 'dado'), isOwner: senders.includes('boss@s.whatsapp.net') }),
    akx: async (ctx, sub) => { if (sub === 'on') { ctx.chats.enable(ctx.jid); await ctx.reply('chat ON'); } },
  };
  const real = await loadBaileys();
  const sent = [];
  const sock = { user: { id: '9:1@s.whatsapp.net' }, sendMessage: async (j, c) => { sent.push({ j, c }); } };
  const store = memoryChats();
  const handle = createHandler({ baileys: real, chatStore: store, ext });
  const say = (text, jid, participant) => handle(sock, { key: { remoteJid: jid, id: 'X' + Math.random(), participant }, message: { conversation: text } });
  await say('.akx on', OTHER_CHAT, 'friend@s.whatsapp.net');
  assert.equal(sent.length, 0);
  await say('.akx on', OTHER_CHAT, 'boss@s.whatsapp.net');
  assert.equal(sent.at(-1).c.text, 'chat ON');
  await say('.dado', OTHER_CHAT, 'friend@s.whatsapp.net');
  assert.match(sent.at(-1).c.text, /Salió/);
  const n = sent.length;
  for (const jid of ['status@broadcast', '1@newsletter', '1@broadcast']) await say('.akx on', jid, 'boss@s.whatsapp.net');
  assert.equal(sent.length, n);
  assert.ok(seen.includes(true));
});

test('carga comandos de private/commands si existe', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxpriv-'));
  fs.writeFileSync(path.join(dir, 'secreto.js'), "module.exports = { name: 'secreto', i18n: { es: { summary: 'x' }, en: { summary: 'x' } }, run: async () => {} };");
  const { map } = loadCommands([path.join(__dirname, '..', 'commands'), dir, path.join(dir, 'no-existe')]);
  assert.ok(map.has('secreto'));
  assert.ok(map.has('s'));
});

test('YouTube con 403: reintenta con otros clientes (android, default sin sdkless...)', { skip: skipTT }, async () => {
  useFakeDownload();
  fs.writeFileSync(MODE, '403');
  fs.writeFileSync(ARGS, '');
  const t = await setup();
  await t.say('.akx on');
  await t.say('.yt https://youtu.be/abc');
  assert.ok(t.sent.some((s) => s.content.video), 'termina bajando con el cliente android');
  assert.match(fs.readFileSync(ARGS, 'utf8'), /player_client=android/);
  fs.writeFileSync(MODE, 'ok');
});

// ---------- v1.5: menú según el archivo, fila de trabajos, .doctor y resultados como documento ----------
const tick = () => new Promise((r) => setImmediate(r));

test('menú según el archivo: un video sin comando pregunta qué hacer y el número elige', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.raw({ videoMessage: { fileLength: 1000 } });
  const menu = t.texts().at(-1);
  assert.match(menu, /Qué quieres hacer/);
  assert.match(menu, /1️⃣ Sticker con sonido/);
  assert.match(menu, /\(\.mp3\)/);
  assert.match(menu, /\.meme/, 'pista para el sticker con texto');
  // las respuestas citan el archivo original
  assert.equal(t.sent.at(-1).opts.quoted.message.videoMessage.fileLength, 1000);
  const n = t.sent.length;
  await t.say('9'); // no existe esa opción
  await t.say('hola');
  assert.equal(t.sent.length, n);
  if (!FF) return;
  await t.say('4'); // 4 = solo el audio
  const a = t.sent.find((s) => s.content.audio);
  assert.ok(a && a.content.mimetype === 'audio/mpeg', 'debe mandar el MP3 del video');
  await t.say('1️⃣'); // también con el emoji del número; el menú sigue sirviendo para otra opción
  assert.equal(t.relayed.length, 1, 'sticker con sonido');
});

test('menú según el archivo: fotos, audios y stickers tienen sus opciones; en inglés sale en inglés', async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.raw({ imageMessage: { caption: 'mira esto' } });
  assert.match(t.texts().at(-1), /1️⃣ Sticker\b[\s\S]*Sticker redondo[\s\S]*blanco y negro/);
  await t.raw({ audioMessage: { ptt: true } });
  assert.match(t.texts().at(-1), /MP3[\s\S]*ardilla[\s\S]*robot/);
  await t.raw({ stickerMessage: { isAnimated: false, audioMessage: {} } });
  assert.match(t.texts().at(-1), /1️⃣ Pasarlo a foto[\s\S]*2️⃣ Sacar su sonido/);
  const n = t.sent.length;
  await t.raw({ stickerMessage: { isAnimated: true } }); // animado sin sonido: no hay nada que ofrecer
  assert.equal(t.sent.length, n);
  await t.say('.lang en');
  await t.raw({ videoMessage: {} });
  assert.match(t.texts().at(-1), /What do you want to do[\s\S]*Sticker with sound/);
});

test('menú según el archivo: no sale con el bot apagado, si lo mandas tú, ni con FILE_MENU apagado', async () => {
  const config = require('../config');
  const t = await setup();
  await t.raw({ videoMessage: {} }); // bot apagado
  assert.equal(t.sent.length, 0);
  await t.say('.akx on');
  const n = t.sent.length;
  await t.raw({ videoMessage: {} }, { fromMe: true }); // lo mandas tú a un contacto
  await t.say('1'); // un número sin menú pendiente no hace nada
  config.FILE_MENU = false;
  try { await t.raw({ videoMessage: {} }); } finally { config.FILE_MENU = true; }
  assert.equal(t.sent.length, n);
  for (const jid of ['120363@g.us', 'status@broadcast']) await t.raw({ videoMessage: {} }, { remoteJid: jid });
  assert.equal(t.sent.length, n);
});

test('fila de trabajos: con 1 lugar, el segundo espera su turno y avisa el puesto', async () => {
  const jobs = require('../core/jobs');
  jobs.setLimit(1);
  try {
    const order = [];
    let release;
    const gate = new Promise((r) => { release = r; }); // fn arranca en una microtarea: el "release" se crea antes
    const first = jobs.run(() => gate.then(() => order.push(1)));
    const events = [];
    const second = jobs.run(() => order.push(2), { onQueued: (p) => events.push(`fila ${p}`), onStart: () => events.push('empieza') });
    const third = jobs.run(() => order.push(3), { onQueued: (p) => events.push(`fila3 ${p}`), onMove: (p) => events.push(`fila3 ahora ${p}`) });
    assert.equal(jobs.count(), 3);
    assert.deepEqual(jobs.status(), { running: 1, waiting: 2, limit: 1 });
    release();
    await Promise.all([first, second, third]);
    assert.deepEqual(order, [1, 2, 3]);
    assert.deepEqual(events, ['fila 1', 'fila3 2', 'empieza', 'fila3 ahora 1']);
    assert.equal(jobs.count(), 0);
    await assert.rejects(jobs.run(() => { throw new Error('x'); })); // un error no traba la fila
    assert.equal(jobs.count(), 0);
  } finally { jobs.setLimit(require('../config').MAX_PARALLEL_JOBS); }
});

test('fila de trabajos en el chat: "puesto 1" y luego edita el mismo mensaje a "tu turno"', async () => {
  const jobs = require('../core/jobs');
  const work = { name: 'trabajo', i18n: { es: { summary: 'x' }, en: { summary: 'x' } }, run: (ctx) => ctx.tracked(async () => ctx.reply('listo')) };
  const t = await setup({ commands: { map: new Map([['trabajo', work]]), list: [work] } });
  t.store.enable(PRIVATE);
  jobs.setLimit(1);
  try {
    let release;
    const gate = new Promise((r) => { release = r; });
    const busy = jobs.run(() => gate);
    const p = t.say('.trabajo');
    await tick();
    assert.match(t.texts().at(-1), /en la fila: puesto \*1\*/);
    const noticeId = t.sent.at(-1).opts.messageId; // el bot elige el id antes de enviar
    release();
    await Promise.all([busy, p]);
    const edit = t.sent.find((s) => s.content.edit);
    assert.ok(edit, 'debe editar el aviso');
    assert.ok(noticeId);
    assert.equal(edit.content.edit.id, noticeId);
    assert.match(edit.content.text, /Tu turno/);
    assert.equal(t.texts().at(-1), 'listo');
  } finally { jobs.setLimit(require('../config').MAX_PARALLEL_JOBS); }
});

test('"doc": solo como primera o última palabra; video/foto/audio pasan a documento', () => {
  const { docFlag, asDocument, safeName } = require('../core/messages');
  assert.deepEqual(docFlag('https://x.com/a doc'), { args: 'https://x.com/a', doc: true });
  assert.deepEqual(docFlag('doc mp3 https://youtu.be/a'), { args: 'mp3 https://youtu.be/a', doc: true });
  assert.deepEqual(docFlag('DOC'), { args: '', doc: true });
  assert.equal(docFlag('Mi doc favorito').doc, false);
  assert.equal(docFlag('').doc, false);
  const b = Buffer.from('x');
  assert.deepEqual(asDocument({ video: b, caption: 'c' }, 'Mi: video?'), { document: b, mimetype: 'video/mp4', fileName: 'Mi video.mp4', caption: 'c' });
  assert.equal(asDocument({ image: b, mimetype: 'image/png' }, 'img').fileName, 'img.png');
  assert.equal(asDocument({ audio: b, mimetype: 'audio/ogg; codecs=opus', ptt: true }, 'robot').fileName, 'robot.ogg');
  assert.equal(asDocument({ audio: b, mimetype: 'audio/mpeg' }, 'x').mimetype, 'audio/mpeg');
  assert.deepEqual(asDocument({ text: 'hola' }, 'x'), { text: 'hola' });
  assert.equal(safeName('../../a\\b'), '.. .. a b');
  assert.equal(safeName(''), 'archivo');
});

test('.mp3 doc manda el audio como documento; sin "doc" como audio normal', { skip: !FF && 'no hay ffmpeg' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.mp3 doc', { video: true });
  const d = t.sent.find((s) => s.content.document);
  assert.ok(d, 'debe mandar un documento');
  assert.equal(d.content.mimetype, 'audio/mpeg');
  assert.equal(d.content.fileName, 'mp3.mp3');
  assert.ok(!t.sent.some((s) => s.content.audio));
});

test('.doctor revisa el equipo y responde en el idioma del chat', async () => {
  const { daysOld } = require('../commands/doctor')._test;
  assert.equal(daysOld('2026.01.01', Date.UTC(2026, 0, 11)), 10);
  assert.equal(daysOld('nightly'), null);
  const t = await setup();
  await t.say('.akx on');
  await t.say('.doctor');
  const r = t.texts().at(-1);
  assert.match(r, /Revisión del bot/);
  assert.match(r, /Node\.js v\d+/);
  assert.match(r, /Trabajos: 0 en curso, 0 en fila/);
  assert.match(r, /Todo bien|cosa\(s\) que revisar/);
  await t.say('.lang en');
  await t.say('.check');
  assert.match(t.texts().at(-1), /Bot check-up[\s\S]*Free memory/);
});

// ---------- chat contigo mismo, comentario "." y el bot no se responde a sí mismo ----------
const SELF = '999@s.whatsapp.net';     // el número del bot (sock.user.id sin ":1")
const SELF_LID = '777@lid';            // su @lid

test('chat contigo mismo: tus archivos (fromMe) sí abren el menú y el número elige', async () => {
  const t = await setup();
  await t.say('.akx on', { jid: SELF, fromMe: true });
  await t.raw({ videoMessage: { fileLength: 1000 } }, { remoteJid: SELF, fromMe: true });
  assert.match(t.texts().at(-1), /Qué quieres hacer/);
  assert.equal(t.sent.at(-1).jid, SELF);
  // también si WhatsApp usa el @lid del bot para ese chat
  t.store.enable(SELF_LID);
  await t.raw({ imageMessage: {} }, { remoteJid: SELF_LID, fromMe: true });
  assert.match(t.texts().at(-1), /Qué quieres hacer/);
  if (!FF) return;
  await t.say('4', { jid: SELF, fromMe: true }); // 4 = solo el audio del video
  assert.ok(t.sent.some((s) => s.content.audio && s.jid === SELF), 'debe mandar el MP3 en tu chat');
});

test('archivo que tú mandas a otro contacto: no abre el menú ni elige con números', async () => {
  const t = await setup();
  await t.say('.akx on');
  const n = t.sent.length;
  await t.raw({ videoMessage: { fileLength: 1000 } }, { fromMe: true });
  await t.raw({ videoMessage: { caption: '.' } }, { fromMe: true });
  await t.say('1', { fromMe: true });
  assert.equal(t.sent.length, n);
  // si el contacto manda un archivo y tú escribes "1", tampoco eliges por él
  await t.raw({ videoMessage: { fileLength: 1000 } });
  const m = t.sent.length;
  await t.say('1', { fromMe: true });
  assert.equal(t.sent.length, m);
});

test('un archivo con comentario "." o un texto que no es comando abre el menú', async () => {
  const t = await setup();
  await t.say('.akx on');
  for (const caption of ['.', '. ', 'mira', '.noexiste']) {
    const n = t.sent.length;
    await t.raw({ videoMessage: { caption, fileLength: 1000 } });
    assert.equal(t.sent.length, n + 1, `comentario ${JSON.stringify(caption)}`);
    assert.match(t.texts().at(-1), /Qué quieres hacer/);
  }
  // un comando que sí existe se ejecuta como siempre (no abre el menú)
  await t.raw({ videoMessage: { caption: '.s ayuda' } });
  assert.match(t.texts().at(-1), /Hacer un sticker/);
  // sin archivo, "." sigue sin hacer nada y ".sx" sigue sugiriendo
  const n = t.sent.length;
  await t.say('.');
  assert.equal(t.sent.length, n);
});

test('el bot no reacciona a sus propias respuestas (también son fromMe)', async () => {
  const t = await setup();
  await t.say('.akx on', { jid: SELF, fromMe: true });
  await t.raw({ videoMessage: {} }, { remoteJid: SELF, fromMe: true });
  const menu = t.sent.at(-1);
  assert.ok(menu.opts.messageId, 'el bot elige el id antes de enviar');
  const n = t.sent.length;
  // WhatsApp le devuelve al bot lo que él mismo mandó: el menú, un video, un "1" o un comando
  const echo = (message) => t.raw(message, { remoteJid: SELF, fromMe: true, id: t.sent[n - 1].opts.messageId });
  await echo({ conversation: menu.content.text });
  await echo({ videoMessage: { caption: '.' } });
  await echo({ conversation: '1' });
  await echo({ conversation: '.ping' });
  assert.equal(t.sent.length, n);
  // un sticker con sonido mandado por relayMessage también queda anotado
  if (!FF) return;
  await t.say('.s', { jid: SELF, video: true, fromMe: true });
  const relayed = t.relayed.at(-1);
  assert.ok(relayed?.opts?.messageId, 'sticker con sonido, con id elegido antes de enviar');
  const before = t.sent.length;
  await t.raw({ stickerMessage: { isAnimated: true, audioMessage: {} } }, { remoteJid: SELF, fromMe: true, id: relayed.opts.messageId });
  assert.equal(t.sent.length, before, 'el eco del sticker no abre el menú');
});

test('chats que acepta una extensión (accepts/gate): sin menú por archivo; los comandos con punto siguen', async () => {
  const OTHER = OTHER_CHAT;
  const ext = {
    accepts: (jid) => jid === OTHER,
    gate: ({ senders, msg }) => ({ allow: true, isOwner: Boolean(msg.key.fromMe) || senders.includes('56955555555@s.whatsapp.net') }),
    isOwner: (senders, fromMe) => fromMe,
  };
  const t = await setup({ ext });
  t.store.enable(OTHER);
  const from = { remoteJid: OTHER, participant: '56911111111@s.whatsapp.net' };
  await t.raw({ videoMessage: { fileLength: 1000 } }, from);
  await t.raw({ videoMessage: { caption: '.' } }, from);
  await t.raw({ imageMessage: {} }, { remoteJid: OTHER, participant: '1@lid', fromMe: true });
  await t.raw({ conversation: '1' }, from);
  assert.equal(t.sent.length, 0, 'en esos chats no hay menú por archivo');
  await t.raw({ conversation: '.dado' }, from);
  assert.match(t.texts().at(-1), /🎲/);
  await t.raw({ conversation: '.ping' }, { remoteJid: OTHER, participant: '1@lid', fromMe: true });
  assert.match(t.texts().at(-1), /Pong/);
});

test('respuesta con número que CITA un menú o un archivo usa ese, no el último menú abierto', async () => {
  const filemenu = require('../core/filemenu');
  const t = await setup();
  await t.say('.akx on');
  await t.raw({ videoMessage: { fileLength: 1000 } }, { id: 'VIDEO1' });
  const videoMenuId = t.sent.at(-1).opts.messageId;
  await t.raw({ imageMessage: {} }, { id: 'FOTO1' });
  const fotoMenuId = t.sent.at(-1).opts.messageId;
  assert.ok(videoMenuId && fotoMenuId && videoMenuId !== fotoMenuId);

  // qué archivo y qué opción elige cada respuesta (sin ejecutar nada)
  const P = PRIVATE;
  assert.deepEqual(filemenu.pick(P, '3', videoMenuId).command, '.s boomerang');
  assert.equal(filemenu.pick(P, '3', videoMenuId).msg.key.id, 'VIDEO1');
  assert.equal(filemenu.pick(P, '3', 'VIDEO1').msg.key.id, 'VIDEO1'); // citando el video mismo
  assert.equal(filemenu.pick(P, '3', fotoMenuId).command, '.s byn');
  assert.equal(filemenu.pick(P, '3').msg.key.id, 'FOTO1');           // sin cita: el último menú
  assert.equal(filemenu.pick(P, '3', 'OTRO'), null);                 // cita algo que no es un menú: nada
  assert.equal(filemenu.pick(P, '5', fotoMenuId), null);             // la foto no tiene opción 5

  if (!FF) return;
  // "3" citando el menú del VIDEO → sticker boomerang del video (con sonido, va por relayMessage)
  const reply = (text, stanzaId) => t.raw({ extendedTextMessage: { text, contextInfo: { stanzaId, quotedMessage: { conversation: 'x' } } } });
  const stickersBefore = t.sent.filter((x) => x.content.sticker).length;
  await reply('3', videoMenuId);
  assert.equal(t.relayed.length, 1, 'debe hacer el sticker del video');
  assert.equal(t.sent.filter((x) => x.content.sticker).length, stickersBefore, 'no debe hacer el sticker de la foto');
  assert.ok(t.relayed[0].message.stickerMessage.audioMessage, 'con el sonido del video');
});

// ---------- pedidos con palabras (sin IA) e IA local con un Ollama simulado ----------
const http = require('http');

// Un Ollama de mentira en 127.0.0.1: reply(último mensaje del usuario, pedido) → texto | { text, delay }
async function fakeOllama(reply) {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', async () => {
      if (req.url === '/api/tags') return res.end(JSON.stringify({ models: [{ name: 'modelo-prueba:latest' }] }));
      if (req.url !== '/api/chat') { res.statusCode = 404; return res.end(); }
      const j = JSON.parse(body);
      calls.push(j);
      let r = await reply(j.messages.at(-1).content, j);
      if (typeof r === 'string') r = { text: r };
      if (r.delay) await new Promise((ok) => setTimeout(ok, r.delay));
      if (!res.destroyed) res.end(JSON.stringify({ model: j.model, message: { role: 'assistant', content: r.text }, done: true }));
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    calls,
    close: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(ok); }),
  };
}

// Corre fn con la IA apuntando al Ollama simulado (y la deja como estaba)
async function withAI(reply, fn, extra = {}) {
  const config = require('../config');
  const old = { ...config.AI };
  const o = await fakeOllama(reply);
  Object.assign(config.AI, { enabled: true, url: o.url, model: 'modelo-prueba', timeoutMs: 3000, perMinute: 100, history: 12 }, extra);
  try { await fn(o); } finally { Object.assign(config.AI, old); await o.close(); }
}
async function withoutAI(fn) {
  const config = require('../config');
  const old = config.AI.enabled;
  config.AI.enabled = false;
  try { await fn(); } finally { config.AI.enabled = old; }
}

test('reglas sin IA: palabras + archivo o link → comando', () => {
  const { detect } = require('../core/intent');
  const d = (text, media, url) => detect({ text, media, url });
  assert.deepEqual(d('pásalo a sticker', 'videoMessage'), { command: 's', args: '' });
  assert.deepEqual(d('Hazlo REDONDO', 'imageMessage'), { command: 's', args: 'circulo' });
  assert.deepEqual(d('sticker boomerang sin sonido', 'videoMessage'), { command: 's', args: 'boomerang mudo' });
  assert.deepEqual(d('make it a round sticker', 'videoMessage'), { command: 's', args: 'circulo' });
  assert.deepEqual(d('solo el audio', 'videoMessage'), { command: 'mp3', args: '' });
  assert.deepEqual(d('voz de ardilla', 'audioMessage'), { command: 'efecto', args: 'ardilla' });
  assert.deepEqual(d('pásalo a foto', 'stickerMessage'), { command: 'img', args: '' });
  assert.deepEqual(d('descárgalo como documento', null, 'https://vm.tiktok.com/x'), { command: 'dl', args: 'https://vm.tiktok.com/x doc' });
  assert.deepEqual(d('hazlo sticker', null, 'https://youtu.be/a'), { command: 'dl', args: 'https://youtu.be/a s' });
  assert.equal(d('hola, ¿cómo estás?', 'videoMessage'), null);
  assert.equal(d('quiero un sticker', null), null, 'sin archivo ni link no adivina');
  assert.equal(d('mira este video', null, 'https://youtu.be/a'), null);
  assert.equal(d('descarga esto', null, 'https://evil.com/x'), null);
});

test('pedidos con palabras funcionan sin IA: avisan "Entendí" y usan el archivo del mensaje, el citado o el del menú', async () => {
  await withoutAI(async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.raw({ videoMessage: { caption: 'pásalo a sticker redondo', fileLength: 1000 } });
    assert.ok(t.texts().some((x) => /Entendí: \*\.s circulo\*/.test(x)));
    if (FF) assert.equal(t.relayed.length, 1, 'sticker redondo con sonido');
    // archivo sin texto → menú; luego "hazlo boomerang" (sin número) usa ese archivo
    await t.raw({ videoMessage: { fileLength: 1000 } }, { id: 'VID2' });
    assert.match(t.texts().at(-1), /Qué quieres hacer/);
    await t.say('hazlo boomerang');
    assert.ok(t.texts().some((x) => /Entendí: \*\.s boomerang\*/.test(x)));
    if (FF) assert.equal(t.relayed.length, 2);
    // charla normal sin IA: no responde nada
    const n = t.sent.length;
    await t.say('jaja qué bueno');
    assert.equal(t.sent.length, n);
    // lo que tú mandas a otro contacto no se interpreta
    await t.raw({ videoMessage: { caption: 'pásalo a sticker' } }, { fromMe: true });
    assert.equal(t.sent.length, n);
  });
});

test('.ia pregunta: responde sin <think> y con negrita de WhatsApp; sin IA avisa que está apagada', async () => {
  await withAI((q) => `<think>pensando en "${q}"</think>Un **agujero negro** es una región del espacio.`, async (o) => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia ¿qué es un agujero negro?');
    assert.equal(t.texts().at(-1), 'Un *agujero negro* es una región del espacio.');
    const sys = o.calls[0].messages[0];
    assert.equal(sys.role, 'system');
    assert.match(sys.content, /responde SOLO con un JSON/);
    assert.match(sys.content, /- s: /, 'le pasa la lista de comandos');
    assert.doesNotMatch(sys.content, /- (akx|ia): /, 'sin los comandos bloqueados');
    assert.equal(o.calls[0].messages.length, 2, 'respuesta suelta: sin historial');
    await t.say('.lang en');
    await t.say('.ia hello');
    assert.match(o.calls.at(-1).messages[0].content, /reply in English[\s\S]*Commands:/);
  });
  await withoutAI(async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia hola');
    assert.match(t.texts().at(-1), /La IA está apagada; los demás comandos siguen funcionando/);
    await t.say('.ping');
    assert.match(t.texts().at(-1), /Pong/);
  });
});

test('modo conversación: .ia on, historial corto por chat, .ia olvidar y .ia off', async () => {
  let n = 0;
  await withAI(() => `respuesta ${++n}`, async (o) => {
    const aichat = require('../core/aichat');
    const t = await setup();
    await t.say('.akx on');
    await t.say('hola'); // sin modo conversación: nada
    assert.equal(o.calls.length, 0);
    await t.say('.ia on');
    assert.match(t.texts().at(-1), /Modo conversación activado/);
    for (let i = 1; i <= 8; i++) await t.say(`mensaje ${i}`);
    assert.equal(t.texts().at(-1), 'respuesta 8');
    assert.equal(aichat.history(PRIVATE).length, 12, 'guarda solo los últimos 12');
    const last = o.calls.at(-1).messages;
    assert.equal(last.length, 1 + 12 + 1, 'sistema + historial + pregunta');
    assert.equal(last.at(-1).content, 'mensaje 8');
    await t.say('.ia');
    assert.match(t.texts().at(-1), /conectada ✅[\s\S]*Modo conversación aquí:\* activado/);
    await t.say('.ia olvidar');
    assert.equal(aichat.history(PRIVATE).length, 0);
    await t.say('.ia off');
    const calls = o.calls.length;
    await t.say('sigues ahí?');
    assert.equal(o.calls.length, calls, 'apagado: ya no va a la IA');
  });
});

test('la IA propone comandos: se valida, avisa "Entendí" y corre por el enrutador; inventados o bloqueados no', async () => {
  const answers = {
    'tira un dado': '{"command":"dado","args":""}',
    'hackea la nasa': '{"command":"hackear","args":"nasa"}',
    'apágate': '{"command":"akx","args":"off"}',
    'dime un número': '<think>uso el dado</think>```json\n{"command":".DADO","args":"20"}\n```',
    'hazlo redondo': '{"command":"s","args":"circulo"}',
  };
  await withAI((q) => answers[q] || 'no sé', async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia on');
    await t.say('tira un dado');
    assert.match(t.texts().at(-2), /Entendí: \*\.dado\*/);
    assert.match(t.texts().at(-1), /🎲/);
    await t.say('hackea la nasa');
    assert.match(t.texts().at(-1), /no lo sé hacer/);
    await t.say('apágate');
    assert.match(t.texts().at(-1), /no lo sé hacer/);
    assert.ok(t.store.isActive(PRIVATE), 'la IA no puede apagar el bot');
    await t.say('dime un número');
    assert.match(t.texts().at(-2), /Entendí: \*\.dado 20\*/);
    // con un archivo en el menú, el comando de la IA se aplica a ese archivo
    await t.raw({ videoMessage: { fileLength: 1000 } });
    await t.say('hazlo redondo');
    assert.ok(t.texts().some((x) => /Entendí: \*\.s circulo\*/.test(x)));
    if (FF) assert.equal(t.relayed.length, 1, 'sticker del video del menú');
  });
});

test('la IA respeta el límite por minuto de los comandos pesados', async () => {
  const config = require('../config');
  const old = config.RATE_LIMIT_PER_MIN;
  config.RATE_LIMIT_PER_MIN = 1;
  try {
    await withAI(() => '{"command":"mp3","args":""}', async () => {
      const t = await setup();
      await t.say('.akx on');
      await t.say('.mp3'); // gasta el único del minuto
      await t.say('.ia pásame el audio');
      assert.match(t.texts().at(-1), /muy rápido/);
    });
  } finally { config.RATE_LIMIT_PER_MIN = old; }
});

test('modo conversación: no habla con lo que mandas a otros contactos; en tu chat contigo mismo sí', async () => {
  await withAI(() => 'hola 👋', async (o) => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia on');
    await t.say('nos vemos mañana', { fromMe: true }); // tú escribiéndole a tu contacto
    assert.equal(o.calls.length, 0);
    await t.say('.akx on', { jid: SELF, fromMe: true });
    await t.say('.ia on', { jid: SELF, fromMe: true });
    await t.say('hola', { jid: SELF, fromMe: true });
    assert.equal(t.texts().at(-1), 'hola 👋');
    assert.equal(o.calls.length, 1);
    // un archivo con texto que no es un pedido → menú, no IA
    await t.raw({ videoMessage: { caption: 'mira esto' } });
    assert.match(t.texts().at(-1), /Qué quieres hacer/);
    assert.equal(o.calls.length, 1);
  });
});

test('chats que acepta una extensión: sin modo conversación ni pedidos sin punto; ".ia pregunta" sí', async () => {
  await withAI(() => 'respuesta', async (o) => {
    const ext = { accepts: (j) => j === OTHER_CHAT, gate: () => ({ allow: true, isOwner: false }) };
    const t = await setup({ ext });
    t.store.enable(OTHER_CHAT);
    const from = { remoteJid: OTHER_CHAT, participant: '56911111111@s.whatsapp.net' };
    await t.raw({ conversation: '.ia on' }, from);
    assert.match(t.texts().at(-1), /respondo solo con \*\.ia tu pregunta\*/);
    await t.raw({ conversation: 'hola bot' }, from);
    await t.raw({ videoMessage: { caption: 'pásalo a sticker' } }, from);
    assert.equal(o.calls.length, 0);
    assert.equal(t.sent.length, 1, 'solo respondió el aviso de ".ia on"');
    await t.raw({ conversation: '.ia hola' }, from);
    assert.equal(t.texts().at(-1), 'respuesta');
  });
});

test('IA caída o lenta: avisa que está apagada (en conversación, una vez cada 5 minutos)', async () => {
  await withAI(() => ({ text: 'tarde', delay: 800 }), async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia hola');
    assert.match(t.texts().at(-1), /La IA está apagada/);
  }, { timeoutMs: 150 });
  const config = require('../config');
  const old = { ...config.AI };
  Object.assign(config.AI, { enabled: true, url: 'http://127.0.0.1:9', timeoutMs: 2000 }); // nadie escucha ahí
  try {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia on');
    assert.match(t.texts().at(-1), /Modo conversación activado[\s\S]*La IA está apagada/);
    const n = t.sent.length;
    await t.say('hola');
    await t.say('¿sigues?');
    assert.equal(t.sent.length, n + 1, 'un solo aviso');
    assert.match(t.texts().at(-1), /La IA está apagada/);
  } finally { Object.assign(config.AI, old); }
});

test('límite por minuto de la IA', async () => {
  await withAI(() => 'ok', async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia uno');
    await t.say('.ia dos');
    assert.equal(t.texts().at(-1), 'ok');
    await t.say('.ia tres');
    assert.match(t.texts().at(-1), /muy rápido/);
  }, { perMinute: 2 });
});

test('.doctor muestra si la IA local está conectada y qué modelo', async () => {
  await withAI(() => 'ok', async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.doctor');
    assert.match(t.texts().at(-1), /✅ IA local: conectada · modelo modelo-prueba/);
  });
  await withoutAI(async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.doctor');
    assert.match(t.texts().at(-1), /ℹ️ IA local: apagada/);
  });
});

test('stripThink y lectura del JSON de comando', () => {
  const { stripThink } = require('../lib/ai');
  const { parseCommand } = require('../core/assistant');
  assert.equal(stripThink('<think>a\nb</think>\nHola'), 'Hola');
  assert.equal(stripThink('razono...</think>Hola'), 'Hola');
  assert.equal(stripThink('Hola<think>se cortó'), 'Hola');
  assert.deepEqual(parseCommand('{"command":"s","args":"circulo"}'), { command: 's', args: 'circulo' });
  assert.deepEqual(parseCommand('<think>x</think> {"command":".YT","args":"  mp3   https://youtu.be/a "}'), { command: 'yt', args: 'mp3 https://youtu.be/a' });
  assert.equal(parseCommand('Claro, uso {"command":"s"} para eso'), null, 'si conversa, no es un comando');
  assert.equal(parseCommand('{"command":"rm -rf /"}'), null);
  assert.equal(parseCommand('{"cmd":"s"}'), null);
});

// ---------- .bola con IA (y frases fijas si no hay IA) ----------
const BALL = require('../commands/juegos').BALL;
const fixedBall = (text, lang = 'es') => BALL[lang].some((p) => text === `🎱 ${p}`);

test('.bola: con la IA local responde ella como bola mágica, en el idioma del chat', async () => {
  await withAI((q) => (/aprobar/.test(q) ? '<think>hmm</think>Las estrellas dicen que **sí**, pero estudia ✨' : 'The stars say yes ✨'), async (o) => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.bola ¿Voy a aprobar el ramo?');
    assert.equal(t.texts().at(-1), '🎱 Las estrellas dicen que *sí*, pero estudia ✨');
    const [sys, user] = o.calls[0].messages;
    assert.match(sys.content, /bola mágica[\s\S]*1 o 2 frases[\s\S]*No inventes datos reales[\s\S]*peligrosos/);
    assert.equal(user.content, '¿Voy a aprobar el ramo?');
    assert.equal(o.calls[0].messages.length, 2, 'sin historial ni lista de comandos');
    await t.say('.lang en');
    await t.say('.8ball Will it rain?');
    assert.equal(t.texts().at(-1), '🎱 The stars say yes ✨');
    assert.match(o.calls[1].messages[0].content, /magic 8-ball[\s\S]*in English/);
  });
});

test('.bola: IA apagada, lenta, que falla o pasada del límite → frase fija, sin mostrar error', async () => {
  // apagada
  await withoutAI(async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.bola ¿Lloverá?');
    assert.ok(fixedBall(t.texts().at(-1)), t.texts().at(-1));
  });
  // lenta (más que el tiempo máximo)
  await withAI(() => ({ text: 'tarde', delay: 800 }), async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.bola ¿Lloverá?');
    assert.ok(fixedBall(t.texts().at(-1)), t.texts().at(-1));
    assert.doesNotMatch(t.texts().join('\n'), /IA está apagada/);
  }, { timeoutMs: 150 });
  // responde algo que no sirve (un JSON de comando)
  await withAI(() => '{"command":"dado","args":""}', async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.bola ¿Gano?');
    assert.ok(fixedBall(t.texts().at(-1)), t.texts().at(-1));
  });
  // respeta el límite por minuto de la IA: la segunda ya no le pregunta
  await withAI(() => 'Sí, la luna lo confirma 🌙', async (o) => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.bola ¿Uno?');
    assert.equal(t.texts().at(-1), '🎱 Sí, la luna lo confirma 🌙');
    await t.say('.bola ¿Dos?');
    assert.ok(fixedBall(t.texts().at(-1)), t.texts().at(-1));
    assert.equal(o.calls.length, 1);
  }, { perMinute: 1 });
});

// ---------- .attp con estilos ----------
const textsticker = require('../lib/textsticker');
const CAN_TEXT = !!FF && textsticker.availableFilters().has('drawtext');
const LONG80 = 'Cuando el profe dice que mañana hay prueba sorpresa de 100% y nadie estudió nada!!'.slice(0, 80);

// Lee un WebP animado: lienzo, bucles, fotogramas (duración y si mezclan con el anterior)
function readWebp(buf) {
  const b = Buffer.from(buf);
  assert.equal(b.toString('latin1', 0, 4), 'RIFF');
  assert.equal(b.toString('latin1', 8, 12), 'WEBP');
  const u24 = (o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
  const info = { animated: false, w: 0, h: 0, loops: null, frames: [] };
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('latin1', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    const d = p + 8;
    if (id === 'VP8X') Object.assign(info, { animated: !!(b[d] & 0x02), w: u24(d + 4) + 1, h: u24(d + 7) + 1 });
    if (id === 'ANIM') info.loops = b.readUInt16LE(d + 4);
    if (id === 'ANMF') info.frames.push({ x: u24(d) * 2, y: u24(d + 3) * 2, w: u24(d + 6) + 1, h: u24(d + 9) + 1, ms: u24(d + 12), blend: !(b[d + 15] & 0x02) });
    p = d + size + (size & 1);
  }
  return info;
}

test('.attp: cada estilo da un WebP animado de 512x512, en bucle, de 2 a 3 s y bajo 500 KB (texto largo)', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  const filters = textsticker.availableFilters();
  for (const id of textsticker.STYLE_IDS) {
    const { webp, style } = await textsticker.animatedText(LONG80, id);
    assert.equal(style, textsticker.usableStyle(id, filters), id);
    const w = readWebp(webp);
    assert.ok(webp.length <= 500 * 1024, `${id}: ${Math.round(webp.length / 1024)} KB`);
    assert.ok(w.animated && w.w === 512 && w.h === 512, id);
    assert.equal(w.loops, 0, `${id}: en bucle`);
    assert.ok(w.frames.length >= 10, `${id}: ${w.frames.length} fotogramas`);
    const total = w.frames.reduce((a, fr) => a + fr.ms, 0);
    assert.ok(total >= 1900 && total <= 3100, `${id}: dura ${total} ms`);
    // sin estelas: los fotogramas de lienzo completo reemplazan al anterior (no se mezclan)
    for (const fr of w.frames) if (fr.w === 512 && fr.h === 512) assert.equal(fr.blend, false, id);
  }
});

test('.attp: si al ffmpeg le falta un filtro o un estilo falla, usa uno simple en vez de fallar', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  const r1 = await textsticker.animatedText('Hola', 'neon', { filters: new Set(['drawtext', 'hue']) });
  assert.equal(r1.style, 'arcoiris');
  assert.equal(textsticker.usableStyle('fuego', new Set(['drawtext'])), 'aparecer');
  const r2 = await textsticker.animatedText('Hola', 'fuego', { filters: new Set(['drawtext']) });
  assert.equal(r2.style, 'aparecer');
  assert.ok(readWebp(r2.webp).animated);
  // un estilo que ffmpeg rechaza → se usa el arcoíris
  const orig = textsticker._build.glitch;
  textsticker._build.glitch = () => ({ dur: 2, graph: 'filtro_que_no_existe[out]' });
  try {
    const r3 = await textsticker.animatedText('Hola', 'glitch');
    assert.equal(r3.style, 'arcoiris');
  } finally {
    textsticker._build.glitch = orig;
  }
});

test('.attp en el chat: estilo, sin estilo, sin texto y ayuda; .ttp sigue quieto', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  const stickers = () => t.sent.filter((s) => s.content.sticker);
  await t.say('.attp neón Hola');
  await t.say('.attp Feliz cumple');
  assert.equal(stickers().length, 2);
  for (const s of stickers()) assert.ok(readWebp(s.content.sticker).animated);
  await t.say('.attp fuego');
  assert.match(t.texts().at(-1), /Escribe el texto/);
  await t.say('.attp ayuda');
  assert.match(t.texts().at(-1), /neon[\s\S]*fuego[\s\S]*\.estilos/);
  await t.say('.ttp Hola');
  assert.equal(stickers().length, 3);
  assert.equal(readWebp(stickers().at(-1).content.sticker).animated, false);
  assert.deepEqual(textsticker.splitStyle('estilo Fire Hi there'), { style: 'fuego', text: 'Hi there' });
  assert.deepEqual(textsticker.splitStyle('Hola mundo'), { style: null, text: 'Hola mundo' });
});

test('.estilos (y .attp estilos) manda una muestra de cada estilo con su nombre', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  const t = await setup();
  await t.say('.akx on');
  await t.say('.estilos');
  const n = textsticker.STYLE_IDS.length;
  const stickers = () => t.sent.filter((s) => s.content.sticker);
  assert.equal(stickers().length, n);
  assert.match(t.texts().at(-2), /Estilos para \.attp/);
  assert.match(t.texts().at(-1), /\.attp neon Hola/);
  for (const s of stickers()) assert.ok(readWebp(s.content.sticker).animated);
  await t.say('.attp estilos'); // las muestras ya están hechas: no se vuelven a crear
  assert.equal(stickers().length, 2 * n);
});

test('reglas sin IA: "hazme un sticker que diga hola con efecto neón" → .attp neon hola', () => {
  const { detect } = require('../core/intent');
  const d = (text, media = null, fromMenu = false) => detect({ text, media, fromMenu });
  const ts = (command, args) => ({ command, args, textOnly: true });
  assert.deepEqual(d('hazme un sticker que diga hola con efecto neón'), ts('attp', 'neon hola'));
  assert.deepEqual(d('Hazme un sticker que diga "Feliz cumple Ana" con letras de fuego'), ts('attp', 'fuego Feliz cumple Ana'));
  assert.deepEqual(d('sticker de fuego que diga te quiero'), ts('attp', 'fuego te quiero'));
  assert.deepEqual(d('un sticker animado que diga buenos días'), ts('attp', 'buenos días'));
  assert.deepEqual(d('sticker animado que diga fuego en el corazón'), ts('attp', 'arcoiris fuego en el corazón'));
  assert.deepEqual(d('hazme un sticker que diga hola'), ts('ttp', 'hola'));
  assert.deepEqual(d('sticker que diga me gusta el fuego'), ts('ttp', 'me gusta el fuego'));
  assert.deepEqual(d('make a sticker that says hi with a neon effect'), ts('attp', 'neon hi'));
  assert.deepEqual(d('sticker that says good morning, glitch style'), ts('attp', 'glitch good morning'));
  // con el archivo del último menú también; con un archivo en el mensaje, sigue siendo sticker del archivo
  assert.deepEqual(d('sticker que diga hola estilo rebote', 'videoMessage', true), ts('attp', 'rebote hola'));
  assert.deepEqual(d('sticker que diga hola estilo rebote', 'videoMessage'), { command: 's', args: '' });
  assert.equal(d('que diga hola'), null);
  assert.equal(d('el sticker de ayer decía hola'), null);
});

test('pedido con palabras en el chat → sticker de texto animado (sin IA)', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  await withoutAI(async () => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('hazme un sticker que diga hola con efecto neón');
    assert.match(t.texts().at(-1), /Entendí: \*\.attp neon hola\*/);
    const st = t.sent.filter((s) => s.content.sticker);
    assert.equal(st.length, 1);
    assert.ok(readWebp(st[0].content.sticker).animated);
  });
});

test('la IA conoce .attp y sus estilos y puede pedirlo', { skip: !CAN_TEXT && 'ffmpeg sin drawtext' }, async () => {
  await withAI(() => '{"command":"attp","args":"fuego hola"}', async (o) => {
    const t = await setup();
    await t.say('.akx on');
    await t.say('.ia hazme un sticker de letras en llamas que diga hola');
    const sys = o.calls[0].messages[0].content;
    assert.match(sys, /- attp: .*neon.*fuego/);
    assert.match(sys, /sticker que diga hola con efecto neón" → \{"command":"attp","args":"neon hola"\}/);
    assert.match(t.texts().at(-1), /Entendí: \*\.attp fuego hola\*/);
    assert.equal(t.sent.filter((s) => s.content.sticker).length, 1);
  });
});

test('.attp: ningún estilo usa un tamaño de letra animado (hace caer al ffmpeg 8.0 de Ubuntu)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxstyle-'));
  try {
    for (const id of textsticker.STYLE_IDS) {
      const { graph } = textsticker._build[id](dir, 'Hola a todos', 12, new Set(['gblur', 'rotate', 'split', 'lut']));
      assert.doesNotMatch(graph, /fontsize='/, id);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
