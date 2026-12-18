// .doctor → revisa que todo lo que necesita el bot esté bien (Node, ffmpeg, yt-dlp, espacio, memoria)
// y dice cómo arreglar lo que falle, en palabras simples.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const jobs = require('../core/jobs');

// Corre un programa y devuelve lo que escribe (o null si no existe o falla). Sin shell y sin ventanas.
function probe(cmd, args, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let out = '';
    let p;
    try {
      p = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return resolve(null);
    }
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} resolve(null); }, timeoutMs);
    p.stdout.on('data', (d) => { if (out.length < 200000) out += d; });
    p.on('error', () => { clearTimeout(timer); resolve(null); });
    p.on('close', (code) => { clearTimeout(timer); resolve(code === 0 ? out : null); });
  });
}

const gb = (bytes) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`);

function freeSpace(dir) {
  try {
    const s = fs.statfsSync(dir);
    return s.bavail * s.bsize;
  } catch {
    return null;
  }
}

// "2025.01.15" → días desde esa fecha (null si no se entiende)
function daysOld(version, now = Date.now()) {
  const m = String(version || '').match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/);
  if (!m) return null;
  return Math.floor((now - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 86400000);
}

const where = () => (process.env.PREFIX || '').includes('com.termux') ? 'termux' : process.platform === 'win32' ? 'windows' : 'linux';

// Qué escribir para arreglarlo, según dónde corre el bot
const FIX = {
  ffmpeg: { termux: '*pkg install ffmpeg*', windows: '*npm install*', linux: '*sudo apt install ffmpeg*' },
  ytdlp: { termux: '*pip install -U yt-dlp*', windows: '*py -m pip install -U yt-dlp*', linux: '*pip install -U yt-dlp*' },
};

module.exports = {
  name: 'doctor',
  aliases: ['revisar', 'check'],
  category: 'bot',
  heavy: true,
  i18n: {
    es: {
      summary: 'Revisa que el bot tenga todo lo que necesita y dice cómo arreglarlo 🩺',
      example: '.doctor',
      help: `*.doctor* — Revisión del bot 🩺

*¿Cómo se usa?*
1️⃣ Escribe *.doctor*
2️⃣ Te digo si está bien: Node.js, ffmpeg (stickers y audio), yt-dlp (descargas), espacio, memoria y la IA local.
3️⃣ Si algo tiene ⚠️, debajo te digo qué escribir para arreglarlo (en el equipo donde corre el bot).`,
      title: '🩺 *Revisión del bot*',
      node: 'Node.js {v}',
      nodeOld: 'Node.js {v} — es viejo, hace falta la versión 20 o más nueva',
      ffmpeg: 'ffmpeg {v}',
      ffmpegNoText: 'ffmpeg {v} — no sabe escribir texto (*.meme* y *.ttp* no van a funcionar). Instala el completo: {fix}',
      ffmpegMissing: 'ffmpeg no encontrado (stickers y audio no funcionan). Instálalo: {fix}',
      ytdlp: 'yt-dlp {v}',
      ytdlpOld: 'yt-dlp {v} — tiene {days} días; las descargas fallan con versiones viejas. Actualiza: {fix}',
      ytdlpMissing: 'yt-dlp no encontrado (las descargas no funcionan). Instálalo: {fix}',
      disk: 'Espacio libre: {free}',
      diskLow: 'Espacio libre: {free} — queda poco; borra fotos o videos del equipo',
      mem: 'Memoria libre: {free}',
      memLow: 'Memoria libre: {free} — queda poca; cierra otras apps',
      cookies: 'cookies.txt: {state}',
      cookiesYes: 'sí (para YouTube/Instagram con sesión)',
      cookiesNo: 'no hay (solo hace falta si YouTube o Instagram piden iniciar sesión)',
      queue: 'Trabajos: {running} en curso, {waiting} en fila (máx {limit} a la vez)',
      aiOff: 'IA local: apagada (se activa en config.local.json, mira el README)',
      aiOk: 'IA local: conectada · modelo {model}',
      aiNoModel: 'IA local: Ollama responde pero falta el modelo {model}. Escribe: *ollama pull {model}*',
      aiDown: 'IA local: no responde en {url}. Abre Ollama (o escribe *ollama serve*)',
      allGood: '✅ *Todo bien.*',
      issues: '⚠️ *Hay {n} cosa(s) que revisar.* Lo que hay que escribir va en la consola del equipo donde corre el bot.',
    },
    en: {
      summary: 'Checks the bot has everything it needs and says how to fix it 🩺',
      example: '.doctor',
      help: `*.doctor* — Bot check-up 🩺

*How do I use it?*
1️⃣ Type *.doctor*
2️⃣ I tell you if these are OK: Node.js, ffmpeg (stickers and audio), yt-dlp (downloads), disk space, memory and the local AI.
3️⃣ If something has ⚠️, I tell you what to type to fix it (on the machine running the bot).`,
      title: '🩺 *Bot check-up*',
      node: 'Node.js {v}',
      nodeOld: 'Node.js {v} — too old, version 20 or newer is needed',
      ffmpeg: 'ffmpeg {v}',
      ffmpegNoText: 'ffmpeg {v} — can\'t draw text (*.meme* and *.ttp* won\'t work). Install the full one: {fix}',
      ffmpegMissing: 'ffmpeg not found (stickers and audio won\'t work). Install it: {fix}',
      ytdlp: 'yt-dlp {v}',
      ytdlpOld: 'yt-dlp {v} — it\'s {days} days old; downloads fail with old versions. Update: {fix}',
      ytdlpMissing: 'yt-dlp not found (downloads won\'t work). Install it: {fix}',
      disk: 'Free space: {free}',
      diskLow: 'Free space: {free} — running low; delete photos or videos from the device',
      mem: 'Free memory: {free}',
      memLow: 'Free memory: {free} — running low; close other apps',
      cookies: 'cookies.txt: {state}',
      cookiesYes: 'yes (for YouTube/Instagram with a login)',
      cookiesNo: 'none (only needed if YouTube or Instagram ask for a login)',
      queue: 'Jobs: {running} running, {waiting} waiting (max {limit} at a time)',
      aiOff: 'Local AI: off (turn it on in config.local.json, see the README)',
      aiOk: 'Local AI: connected · model {model}',
      aiNoModel: 'Local AI: Ollama answers but model {model} is missing. Type: *ollama pull {model}*',
      aiDown: 'Local AI: not answering at {url}. Open Ollama (or type *ollama serve*)',
      allGood: '✅ *All good.*',
      issues: '⚠️ *{n} thing(s) to check.* What to type goes in the console of the machine running the bot.',
    },
  },

  async run(ctx) {
    const { t } = ctx;
    const env = where();
    const fix = (tool) => FIX[tool][env];
    const lines = [];
    let problems = 0;
    const ok = (key, vars) => lines.push(`✅ ${t(key, vars)}`);
    const bad = (key, vars) => { problems++; lines.push(`⚠️ ${t(key, vars)}`); };
    const info = (key, vars) => lines.push(`ℹ️ ${t(key, vars)}`);

    await ctx.react('🩺');

    // Node.js
    const major = parseInt(process.versions.node, 10);
    (major >= 20 ? ok : bad)(major >= 20 ? 'node' : 'nodeOld', { v: process.version });

    // ffmpeg (y si sabe escribir texto: drawtext)
    let ffPath = null;
    try { ffPath = require('../lib/converter').ffmpegPath; } catch {}
    const [ffVer, ffFilters] = ffPath ? await Promise.all([probe(ffPath, ['-version']), probe(ffPath, ['-hide_banner', '-filters'])]) : [null, null];
    if (!ffVer) bad('ffmpegMissing', { fix: fix('ffmpeg') });
    else {
      const v = (ffVer.split('\n')[0].match(/version\s+(\S+)/) || [])[1] || '?';
      if (ffFilters && !/\bdrawtext\b/.test(ffFilters)) bad('ffmpegNoText', { v, fix: fix('ffmpeg') });
      else ok('ffmpeg', { v });
    }

    // yt-dlp (y si está desactualizado: YouTube y TikTok cambian seguido)
    let yt = null;
    try {
      const y = require('../lib/downloader').findYtDlp();
      const out = await probe(y.cmd, [...y.pre, '--version']);
      yt = out ? out.trim().split('\n')[0] : null;
    } catch {}
    if (!yt) bad('ytdlpMissing', { fix: fix('ytdlp') });
    else {
      const days = daysOld(yt);
      if (days !== null && days > 90) bad('ytdlpOld', { v: yt, days, fix: fix('ytdlp') });
      else ok('ytdlp', { v: yt });
    }

    // Espacio en disco (donde está el bot y la carpeta temporal, el menor)
    const frees = [freeSpace(path.join(__dirname, '..')), freeSpace(os.tmpdir())].filter((x) => x !== null);
    if (frees.length) {
      const free = Math.min(...frees);
      (free < 500 * 1024 ** 2 ? bad : ok)(free < 500 * 1024 ** 2 ? 'diskLow' : 'disk', { free: gb(free) });
    }

    // Memoria
    const mem = os.freemem();
    (mem < 150 * 1024 ** 2 ? bad : ok)(mem < 150 * 1024 ** 2 ? 'memLow' : 'mem', { free: gb(mem) });

    // Informativos
    const hasCookies = fs.existsSync(path.join(__dirname, '..', 'cookies.txt'));
    info('cookies', { state: t(hasCookies ? 'cookiesYes' : 'cookiesNo') });
    // El diagnóstico ocupa un lugar mientras se ejecuta. Muestra los otros trabajos.
    const queue = jobs.status();
    info('queue', { ...queue, running: Math.max(0, queue.running - 1) });

    // IA local (opcional): solo cuenta como problema si está activada y no responde
    const st = await require('../lib/ai').status();
    if (!st.enabled) info('aiOff');
    else if (!st.ok) bad('aiDown', st);
    else if (!st.hasModel) bad('aiNoModel', st);
    else ok('aiOk', st);

    await ctx.reply(`${t('title')}\n\n${lines.join('\n')}\n\n${problems ? t('issues', { n: problems }) : t('allGood')}`);
  },

  _test: { daysOld, probe },
};
