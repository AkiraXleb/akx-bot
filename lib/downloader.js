// Descargas con yt-dlp: TikTok, YouTube, Instagram y X
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const config = require('../config');

const TIMEOUT_MS = 300 * 1000;

// Plataformas que sabe descargar. "impersonate": se hace pasar por Chrome (TikTok, Instagram y X lo piden).
const PLATFORMS = {
  tiktok: { label: 'TikTok', hosts: ['tiktok.com'], impersonate: true },
  youtube: { label: 'YouTube', hosts: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'], impersonate: false },
  instagram: { label: 'Instagram', hosts: ['instagram.com', 'instagr.am'], impersonate: true },
  x: { label: 'X', hosts: ['x.com', 'twitter.com'], impersonate: true },
};

// Error con un texto traducible: el bot lo muestra en el idioma del chat (clave "err.CODIGO" de core/locales.js)
function fail(code, vars, message) {
  return Object.assign(new Error(message || code), { i18n: `err.${code}`, vars });
}

// "https://youtu.be/xxx" → 'youtube'  (null si no es una plataforma compatible)
function platformOf(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:' && x.protocol !== 'http:') return null;
    const host = x.hostname.toLowerCase();
    return Object.keys(PLATFORMS).find((k) => PLATFORMS[k].hosts.some((d) => host === d || host.endsWith('.' + d))) || null;
  } catch {
    return null;
  }
}

// Primer link que aparezca en el texto (respeta mayúsculas: los códigos de los links las distinguen)
function extractUrl(text) {
  const m = (text || '').match(/https?:\/\/[^\s]+/i);
  return m ? m[0].replace(/[)\].,;!?]+$/, '') : null;
}

let ytdlpCmd; // { cmd, pre } una vez encontrado

// ¿Este yt-dlp puede hacerse pasar por Chrome? (hace falta curl_cffi)
function canImpersonate(c) {
  try {
    const r = spawnSync(c.cmd, [...c.pre, '--list-impersonate-targets'], { encoding: 'utf8', timeout: 20000, windowsHide: true });
    return (r.stdout || '').split('\n').some((l) => /chrome/i.test(l) && !/unavailable/i.test(l));
  } catch {
    return false;
  }
}

// Entre varias instalaciones (pasa con varios Pythons), elige la primera que funcione
// y sepa impersonar Chrome; si ninguna sabe, la primera que funcione.
function pickBest(candidates) {
  const working = [];
  for (const c of candidates) {
    try {
      const r = spawnSync(c.cmd, [...c.pre, '--version'], { stdio: 'ignore', timeout: 15000, windowsHide: true });
      if (r.status === 0) working.push(c);
    } catch {}
  }
  return working.find(canImpersonate) || working[0] || null;
}

function findYtDlp() {
  if (ytdlpCmd) return ytdlpCmd;
  const candidates = [];
  if (process.env.YTDLP_PATH) candidates.push({ cmd: process.env.YTDLP_PATH, pre: [] });
  candidates.push({ cmd: 'yt-dlp', pre: [] });
  candidates.push({ cmd: 'python3', pre: ['-m', 'yt_dlp'] });
  candidates.push({ cmd: 'python', pre: ['-m', 'yt_dlp'] });
  if (process.platform === 'win32') candidates.push({ cmd: 'py', pre: ['-m', 'yt_dlp'] });
  const best = pickBest(candidates);
  if (best) return (ytdlpCmd = best);
  throw fail('NO_YTDLP', {}, 'yt-dlp no instalado');
}

function run(cmd, args, platform, timeoutMs) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let err = '';
    let timedOut = false;
    p.stderr.on('data', (d) => { err = (err + d).slice(-65536); });
    const timer = setTimeout(() => {
      timedOut = true;
      p.kill('SIGKILL');
    }, timeoutMs);
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) return reject(fail('TIMEOUT', { platform: PLATFORMS[platform].label }, 'timeout'));
      code === 0 ? resolve(err) : reject(Object.assign(new Error(err.trim().split('\n').pop() || `yt-dlp código ${code}`), { stderr: err }));
    });
  });
}

// Traduce lo que dijo yt-dlp a un código de error entendible
function classify(stderr) {
  const s = (stderr || '').toLowerCase();
  if (s.includes('not a bot') || (s.includes('confirm you') && s.includes('sign in'))) return 'BOTCHECK';
  if (s.includes('max-filesize') || s.includes('larger than')) return 'TOO_BIG';
  if (s.includes('does not pass filter') || s.includes('duration')) return 'TOO_LONG';
  if (s.includes('ffmpeg') && (s.includes('not found') || s.includes('not installed') || s.includes('ffprobe'))) return 'NO_FFMPEG';
  if (s.includes('private')) return 'PRIVATE';
  if (s.includes('login') || s.includes('log in') || s.includes('sign in') || s.includes('cookies') || s.includes('rate-limit')) return 'LOGIN';
  if (s.includes('no video') || s.includes('no video formats') || s.includes('there is no video')) return 'NO_VIDEO';
  if (s.includes('unavailable') || s.includes('removed') || s.includes('deleted') || s.includes('404') || s.includes('does not exist')) return 'UNAVAILABLE';
  if (s.includes('unexpected response from webpage') || s.includes('unable to extract') || s.includes('403') || s.includes('captcha') || s.includes('unsupported url')) return 'BLOCKED';
  return 'GENERIC';
}

// Un intento de descarga con una calidad concreta. Devuelve { buffer, kind, title }.
async function attempt(url, platform, { audio, height, deadline }) {
  const { cmd, pre } = findYtDlp();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxdl-'));
  try {
    const titleFile = path.join(dir, 'title.txt');
    const base = [
      ...pre,
      '--no-playlist', '--playlist-items', '1', '--no-warnings', '--no-progress',
      '--max-filesize', String(config.MAX_DOWNLOAD_BYTES),
      '--match-filters', `duration<=?${config.MAX_DOWNLOAD_MINUTES * 60}`,
      '--print-to-file', '%(title).100s', titleFile,
      '-o', path.join(dir, 'media.%(ext)s'),
    ];
    try { base.push('--ffmpeg-location', require('./converter').ffmpegPath); } catch {}

    if (audio) {
      base.push('-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '5');
    } else {
      const h = height ? `[height<=${height}]` : '';
      base.push('-f', height
        ? `bv*${h}[vcodec^=avc1]+ba[acodec^=mp4a]/b${h}[vcodec^=avc1]/bv*${h}+ba/b${h}/b`
        : 'best[vcodec^=avc1]/bv*[vcodec^=avc1]+ba/best[ext=mp4]/best',
        '--merge-output-format', 'mp4');
    }
    // cookies.txt opcional (exportadas del navegador) para contenido que pide iniciar sesión
    const cookies = path.join(__dirname, '..', 'cookies.txt');
    if (fs.existsSync(cookies)) base.push('--cookies', cookies);

    // Si la plataforma bloquea lo que no parece un navegador, 1º se hace pasar por Chrome;
    // si esta instalación no puede (o falla por otra cosa), 2º intento normal.
    // YouTube exige resolver un desafío en JavaScript (desde yt-dlp 2025.11): se usa el mismo Node que corre el bot,
    // y si falta el solucionador (yt-dlp-ejs) yt-dlp lo baja de su GitHub oficial.
    // Si este yt-dlp es viejo y no conoce esas opciones, el 2º intento va sin ellas.
    const js = ['--js-runtimes', `node:${process.execPath}`, '--remote-components', 'ejs:github'];
    // Si YouTube responde 403 al bajar el video, se prueba con otros "clientes" de YouTube (cambian seguido).
    const ea = (c) => ['--extractor-args', `youtube:player_client=${c}`];
    const attempts = platform === 'youtube'
      ? [js, [...js, ...ea('android')], [...js, ...ea('default,-android_sdkless')], [...js, ...ea('ios,tv')], []]
      : PLATFORMS[platform].impersonate ? [['--impersonate', 'chrome'], []] : [[]];
    let lastErr;
    for (const extra of attempts) {
      try {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw fail('TIMEOUT', { platform: PLATFORMS[platform].label }, 'timeout');
        await run(cmd, [...base, ...extra, '--', url], platform, remaining); // el "--" evita que el link se lea como opción
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        if (e.i18n) throw e; // timeout u otros ya traducidos: no reintentar
        // si el problema es del contenido (pesado, privado, borrado...), repetir sin Chrome no cambia nada
        if (['TOO_BIG', 'TOO_LONG', 'PRIVATE', 'UNAVAILABLE', 'NO_VIDEO', 'NO_FFMPEG'].includes(classify(e.stderr))) throw e;
      }
    }
    if (lastErr) throw lastErr;

    // el archivo más grande que haya quedado (ignorando el del título)
    const files = fs.readdirSync(dir).filter((f) => f.startsWith('media.') && !f.endsWith('.part'))
      .map((f) => ({ f, size: fs.statSync(path.join(dir, f)).size })).sort((x, y) => y.size - x.size);
    if (!files.length) throw fail('NO_VIDEO', {}, 'sin archivo');
    // El tamaño final puede aumentar al combinar video y audio o convertir a MP3.
    if (files[0].size > config.MAX_DOWNLOAD_BYTES) {
      throw fail('TOO_BIG', { mb: Math.round(config.MAX_DOWNLOAD_BYTES / 1048576) }, 'archivo final demasiado grande');
    }
    let title = '';
    try { title = fs.readFileSync(titleFile, 'utf8').trim(); } catch {}
    return { buffer: fs.readFileSync(path.join(dir, files[0].f)), kind: audio ? 'audio' : 'video', title };
  } catch (e) {
    if (!e.i18n) {
      const code = classify(e.stderr || e.message);
      e.i18n = `err.${code}`;
      e.vars = { platform: PLATFORMS[platform].label, mb: Math.round(config.MAX_DOWNLOAD_BYTES / 1048576), min: config.MAX_DOWNLOAD_MINUTES };
    }
    throw e;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Descarga el contenido de un link de TikTok, YouTube, Instagram o X.
 *   options.audio  → solo el audio (mp3)
 *   options.height → calidad máxima (360, 480, 720, 1080...)
 * Si en YouTube pesa demasiado y no pediste calidad, baja sola (720 → 480 → 360).
 * Devuelve { buffer, kind: 'video' | 'audio', title }.
 */
async function download(url, options = {}) {
  const platform = platformOf(url);
  if (!platform) throw fail('BAD_LINK', {}, 'link no compatible');
  const heights = options.audio ? [null] : options.height ? [options.height] : platform === 'youtube' ? [720, 480, 360] : [null];
  const deadline = Date.now() + TIMEOUT_MS;
  let last;
  for (const height of heights) {
    try {
      return await attempt(url, platform, { audio: options.audio, height, deadline });
    } catch (e) {
      last = e;
      if (e.i18n !== 'err.TOO_BIG') throw e; // solo "muy pesado" prueba con menos calidad
    }
  }
  throw last;
}

module.exports = { _reset: () => { ytdlpCmd = undefined; }, _setCommand: (command) => { ytdlpCmd = command; },
  download, platformOf, extractUrl, findYtDlp, pickBest, PLATFORMS };
