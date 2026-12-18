const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { Readable } = require('stream');
const { setTimeout: delay } = require('timers/promises');

const { createConnection } = require('../core/connection');
const { downloadLimited } = require('../core/media');
const { readJson, writeJson, isRecord } = require('../core/json-store');
const jobs = require('../core/jobs');
const reminders = require('../core/reminders');
const updater = require('../core/updater');

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akx-stability-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('reconexión: arranque único, espera progresiva y socket cerrado invalidado', async (t) => {
  const sockets = [];
  const attempts = [];
  const handled = [];
  let terminal = 0;
  const baileys = {
    DisconnectReason: { loggedOut: 401, connectionReplaced: 440 },
    Browsers: { ubuntu: () => [] },
    useMultiFileAuthState: async () => ({ state: { creds: { registered: true } }, saveCreds: async () => {} }),
    fetchLatestBaileysVersion: async () => ({ version: [2, 3, 4] }),
    makeWASocket() {
      const sock = { ev: new EventEmitter(), end: async () => {} };
      sockets.push(sock);
      return sock;
    },
  };
  const connection = createConnection({ baileys, authDir: temporary(t),
    handle: async (_, msg) => handled.push(msg),
    retryDelay: (n) => { attempts.push(n); return 5; }, log: () => {}, onTerminal: () => { terminal++; },
  });
  t.after(() => connection.stop());
  await Promise.all([connection.start(), connection.start()]);
  assert.equal(sockets.length, 1);
  const first = sockets[0];
  const update = (sock, connection, code) => sock.ev.emit('connection.update', {
    connection, lastDisconnect: { error: { output: { statusCode: code } } },
  });
  update(first, 'open');
  assert.equal(connection.getSocket(), first);
  update(first, 'close', 408);
  update(first, 'close', 408);
  assert.equal(connection.getSocket(), null);
  assert.equal(first.ev.listenerCount('messages.upsert'), 0);
  first.ev.emit('messages.upsert', { type: 'notify', messages: ['viejo'] });
  await delay(30);
  assert.equal(sockets.length, 2);
  update(sockets[1], 'close', 408);
  await delay(30);
  assert.equal(sockets.length, 3);
  update(sockets[2], 'open');
  sockets[2].ev.emit('messages.upsert', { type: 'notify', messages: ['actual'] });
  update(sockets[2], 'close', 401);
  await delay(20);
  assert.deepEqual(attempts, [0, 1]);
  assert.deepEqual(handled, ['actual']);
  assert.equal(connection.getSocket(), null);
  assert.equal(sockets.length, 3);
  assert.equal(terminal, 1);
});

test('descarga multimedia: utiliza streaming, comprueba metadatos y aborta contenido demasiado grande', async () => {
  let calls = 0;
  const target = { message: { videoMessage: { fileLength: 2 } } };
  const context = {};
  const opts = { limit: 5, timeoutMs: 500 };
  const baileys = { downloadMediaMessage: async (_, type) => {
    calls++;
    assert.equal(type, 'stream');
    return Readable.from([Buffer.from('abc'), Buffer.from('de')]);
  } };
  assert.equal((await downloadLimited(baileys, target, context, opts)).toString(), 'abcde');
  await assert.rejects(downloadLimited(baileys, target, context, { ...opts, limit: 4 }), { i18n: 'err.MEDIA_BIG' });
  target.message.videoMessage.fileLength = 999;
  await assert.rejects(downloadLimited(baileys, target, context, opts), { i18n: 'err.MEDIA_BIG' });
  assert.equal(calls, 2);
});

test('descarga multimedia sin respuesta se cancela y libera el stream', async () => {
  const stream = new Readable({ read() {} });
  let signal;
  const baileys = { downloadMediaMessage: async (_, __, options) => {
    signal = options.options.signal;
    return stream;
  } };
  await assert.rejects(downloadLimited(baileys, { message: {} }, {}, { limit: 10, timeoutMs: 20 }), { i18n: 'err.MEDIA_TIMEOUT' });
  assert.ok(stream.destroyed);
  assert.ok(signal.aborted);
});

test('fila limitada, cierre de admisión y recuperación tras un error', async () => {
  jobs.setLimit(1, 1);
  try {
    let release;
    const running = jobs.run(() => new Promise((resolve) => { release = resolve; }));
    const queued = jobs.run(() => 'ok');
    await assert.rejects(jobs.run(() => {}), { i18n: 'queue.full' });
    jobs.pause();
    await assert.rejects(jobs.run(() => {}), { i18n: 'queue.full' });
    const idle = jobs.waitIdle();
    release();
    await running;
    assert.equal(await queued, 'ok');
    await idle;
    assert.equal(jobs.count(), 0);
    jobs.resume();
    await assert.rejects(jobs.run(() => { throw new Error('fallo'); }), /fallo/);
    assert.equal(await jobs.run(() => 'sigue'), 'sigue');
  } finally {
    jobs.resume();
    jobs.setLimit(2, 24);
  }
});

test('el enrutador reserva la cola antes de descargar y rechaza el exceso', async (t) => {
  const config = require('../config');
  const previous = [config.MAX_PARALLEL_JOBS, config.MAX_QUEUED_JOBS, config.MAX_VIDEO_BYTES];
  [config.MAX_PARALLEL_JOBS, config.MAX_QUEUED_JOBS, config.MAX_VIDEO_BYTES] = [1, 1, 5];
  t.after(() => {
    [config.MAX_PARALLEL_JOBS, config.MAX_QUEUED_JOBS, config.MAX_VIDEO_BYTES] = previous;
    jobs.setLimit(previous[0], previous[1]);
  });
  const { createHandler } = require('../core/bot');
  let downloads = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const baileys = { downloadMediaMessage: async () => {
    downloads++;
    if (downloads === 1) await gate;
    return Readable.from([Buffer.from('12345')]);
  } };
  const cmd = { name: 'trabajo', heavy: true, run: async (ctx) => {
    const data = await ctx.download(ctx.msg);
    await ctx.tracked(() => ctx.reply(data.toString()));
  } };
  const sent = [];
  const sock = { sendMessage: async (_, content) => {
    sent.push(content);
    return { key: { id: 'notice' } };
  } };
  const handle = createHandler({ baileys, commands: { list: [cmd], map: new Map([[cmd.name, cmd]]) }, ext: {},
    chatStore: { isPrivateChat: () => true, isActive: () => true } });
  const request = (id, length = 1) => handle(sock, {
    key: { id, remoteJid: 'stability-test@s.whatsapp.net' },
    message: { videoMessage: { caption: '.trabajo', fileLength: length } },
  });
  const first = request('first');
  await Promise.resolve();
  const second = request('second');
  await request('third');
  assert.equal(downloads, 1);
  assert.ok(sent.some((s) => /no puedo aceptar/.test(s.text)));
  release();
  await Promise.all([first, second]);
  assert.equal(downloads, 2);
  await request('second');
  assert.equal(downloads, 2, 'una notificación repetida no debe ejecutar de nuevo');
  await request('big', 99);
  assert.equal(downloads, 2);
  assert.match(sent.at(-1).text, /muy pesado/);
  assert.equal(jobs.count(), 0);
});

test('IA local: limita las consultas simultáneas y libera el lugar después del fallo', async (t) => {
  const config = require('../config');
  const ai = require('../lib/ai');
  const saved = { ...config.AI };
  const fetch = global.fetch;
  let fail;
  global.fetch = () => new Promise((_, reject) => { fail = reject; });
  config.AI.enabled = true;
  config.AI.parallel = 1;
  t.after(() => { global.fetch = fetch; Object.assign(config.AI, saved); });
  const first = ai.chat([]);
  await assert.rejects(ai.chat([]), { code: 'AI_BUSY' });
  fail(new Error('sin conexión'));
  await assert.rejects(first, { code: 'AI_DOWN' });
  global.fetch = async () => ({ ok: true, json: async () => ({ message: { content: 'listo' } }) });
  assert.equal(await ai.chat([]), 'listo');
});

test('ffmpeg interrumpe conversiones lentas y maneja ejecutables que ya no existen', async () => {
  const { spawnSync } = require('child_process');
  const missing = spawnSync(process.execPath, ['-e', `
    const assert = require('node:assert/strict');
    const { runFfmpeg } = require('./lib/converter');
    assert.rejects(runFfmpeg([]), { i18n: 'err.NO_FFMPEG' }).catch(() => { process.exitCode = 1; });
  `], { cwd: path.join(__dirname, '..'), env: { ...process.env, FFMPEG_PATH: path.join(os.tmpdir(), 'akx-missing-ffmpeg') }, windowsHide: true });
  assert.equal(missing.status, 0, missing.stderr?.toString());
  const config = require('../config');
  const old = config.FFMPEG_TIMEOUT_MS;
  config.FFMPEG_TIMEOUT_MS = 50;
  try {
    const { runFfmpeg } = require('../lib/converter');
    await assert.rejects(runFfmpeg(['-re', '-f', 'lavfi', '-i', 'testsrc=duration=5', '-f', 'null', '-']), { i18n: 'err.FFMPEG_TIMEOUT' });
  } finally { config.FFMPEG_TIMEOUT_MS = old; }
});

test('recordatorios: sin envíos solapados, se reintenta con el mismo id y se pausa un chat apagado', async (t) => {
  const jid = 'stability-test@s.whatsapp.net';
  const now = Date.now();
  const ids = [];
  reminders.add(jid, now, 'prueba');
  t.after(() => { while (reminders.ofChat(jid).length) reminders.remove(jid, 0); });
  const canSend = (j) => j === jid;
  const format = (r) => r.text;
  let release;
  const sock = { sendMessage: async (_, __, options) => {
    ids.push(options.messageId);
    if (ids.length === 1) await new Promise((_, reject) => { release = reject; });
  } };
  await reminders.deliverDue(() => sock, format, () => false, now);
  assert.equal(ids.length, 0);
  const first = reminders.deliverDue(() => sock, format, canSend, now);
  await reminders.deliverDue(() => sock, format, canSend, now);
  assert.equal(ids.length, 1);
  release(new Error('conexión caída'));
  await first;
  assert.equal(reminders.ofChat(jid).length, 1);
  await reminders.deliverDue(() => null, format, canSend, now);
  assert.equal(ids.length, 1);
  await reminders.deliverDue(() => sock, format, canSend, now);
  assert.equal(ids[0], ids[1]);
  assert.equal(reminders.ofChat(jid).length, 0);
});

test('guardado JSON atómico: se conserva el archivo anterior si falla la escritura', (t) => {
  const dir = temporary(t);
  const file = path.join(dir, 'data.json');
  writeJson(file, { value: 1 });
  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => writeJson(file, cyclic));
  assert.deepEqual(readJson(file, {}, isRecord), { value: 1 });
  assert.deepEqual(fs.readdirSync(dir), ['data.json']);
  writeJson(file, { value: 2 });
  assert.deepEqual(readJson(file, {}, isRecord), { value: 2 });
});

function updateFixture(t, { npmFails = false, mergeFails = false } = {}) {
  const root = temporary(t);
  fs.mkdirSync(path.join(root, '.git'));
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'node_modules', 'old'), 'anterior');
  let head = 'old';
  const calls = [];
  const execute = async (cmd, args, opts) => {
    calls.push([cmd, ...args]);
    if (cmd === 'npm') {
      if (npmFails) return { code: 1, out: 'fallo' };
      fs.mkdirSync(path.join(opts.cwd, 'node_modules'));
      fs.writeFileSync(path.join(opts.cwd, 'node_modules', 'new'), 'nuevo');
      return { code: 0, out: '' };
    }
    let out = '';
    switch (args[0]) {
      case 'rev-parse': out = args[1] === 'HEAD' ? head : 'new'; break;
      case 'diff': out = 'package.json\npackage-lock.json'; break;
      case 'show': out = '{}'; break;
      case 'merge':
        if (mergeFails) return { code: 1, out: 'fallo' };
        head = 'new';
        break;
    }
    return { code: 0, out };
  };
  return { root, execute, calls, getHead: () => head };
}

test('actualizador: descarga diferida, sin modificar dependencias del bot activo', async (t) => {
  const f = updateFixture(t);
  const result = await updater.updateBotCode({ ...f, defer: true });
  assert.ok(result.pending);
  assert.ok(!f.calls.some(([cmd]) => cmd === 'npm'));
  assert.equal(f.getHead(), 'old');
});

for (const [name, options, expected] of [
  ['fallo npm', { npmFails: true }, 'old'],
  ['fallo merge', { mergeFails: true }, 'old'],
  ['correcta', {}, 'new'],
]) {
  test(`actualizador: instalación ${name} conserva la versión coherente`, async (t) => {
    const f = updateFixture(t, options);
    const result = await updater.updateBotCode(f);
    assert.equal(result.updated, expected === 'new');
    assert.equal(f.getHead(), expected);
    assert.deepEqual(fs.readdirSync(path.join(f.root, 'node_modules')), [expected]);
    assert.deepEqual(fs.readdirSync(path.join(f.root, 'data')), []);
  });
}

test('actualizador: recupera las dependencias de una actualización interrumpida', async (t) => {
  const f = updateFixture(t);
  const data = path.join(f.root, 'data');
  const stage = path.join(data, 'update-interrupted');
  fs.mkdirSync(stage, { recursive: true });
  fs.renameSync(path.join(f.root, 'node_modules'), path.join(stage, 'previous-modules'));
  fs.mkdirSync(path.join(f.root, 'node_modules'));
  fs.writeFileSync(path.join(f.root, 'node_modules', 'new'), 'incompleto');
  writeJson(path.join(data, 'update-pending.json'), { stage, remote: 'new', hadPrevious: true });
  await updater.recoverUpdate(f.root, f.execute);
  assert.deepEqual(fs.readdirSync(path.join(f.root, 'node_modules')), ['old']);
  assert.deepEqual(fs.readdirSync(data), []);
});
