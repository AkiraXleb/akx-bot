// Descarga de videos de TikTok con yt-dlp
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_BYTES = 50 * 1024 * 1024;
const TIMEOUT_MS = 120 * 1000;

// Solo se aceptan links de TikTok (tiktok.com y sus subdominios, como vm.tiktok.com)
function isTikTokUrl(u) {
  try {
    const x = new URL(u);
    return (x.protocol === 'https:' || x.protocol === 'http:') && /(^|\.)tiktok\.com$/i.test(x.hostname);
  } catch {
    return false;
  }
}

// Primer link que aparezca en el texto (respeta mayúsculas: los códigos de TikTok las distinguen)
function extractUrl(text) {
  const m = (text || '').match(/https?:\/\/[^\s]+/i);
  return m ? m[0].replace(/[)\].,;!?]+$/, '') : null;
}

let ytdlpCmd; // { cmd, pre } una vez encontrado

// ¿Este yt-dlp puede hacerse pasar por Chrome? (hace falta curl_cffi)
function canImpersonate(c) {
  try {
    const r = spawnSync(c.cmd, [...c.pre, '--list-impersonate-targets'], { encoding: 'utf8', timeout: 20000 });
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
      const r = spawnSync(c.cmd, [...c.pre, '--version'], { stdio: 'ignore', timeout: 15000 });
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
  const err = new Error('yt-dlp no instalado');
  err.friendly = '⚠️ Falta yt-dlp en el equipo donde corre el bot. En Termux: *pip install -U yt-dlp*';
  throw err;
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      reject(Object.assign(new Error('timeout'), { friendly: '⚠️ TikTok tardó demasiado en responder. Intenta de nuevo.' }));
    }, TIMEOUT_MS);
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      code === 0 ? resolve(err) : reject(Object.assign(new Error(err.trim().split('\n').pop() || `yt-dlp código ${code}`), { stderr: err }));
    });
  });
}

/**
 * Descarga el video del link y devuelve un Buffer (mp4).
 */
async function downloadTikTok(url) {
  if (!isTikTokUrl(url)) {
    const e = new Error('link inválido');
    e.friendly = '⚠️ Ese link no es de TikTok.';
    throw e;
  }
  const { cmd, pre } = findYtDlp();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxtt-'));
  try {
    const base = [
      ...pre,
      '--no-playlist', '--no-warnings', '--no-progress',
      '--max-filesize', String(MAX_BYTES),
      '-f', 'best[vcodec^=avc1]/best[ext=mp4]/best',
      '-o', path.join(dir, 'video.%(ext)s'),
    ];
    // cookies.txt opcional (exportadas del navegador) para videos que TikTok bloquea
    const cookies = path.join(__dirname, '..', 'cookies.txt');
    if (fs.existsSync(cookies)) base.push('--cookies', cookies);

    // 1º se hace pasar por Chrome (TikTok bloquea peticiones que no parecen de un navegador);
    // si esta instalación no puede, 2º intento normal.
    const attempts = [['--impersonate', 'chrome'], []];
    let stderr = '';
    let lastErr;
    for (const extra of attempts) {
      try {
        stderr = await run(cmd, [...base, ...extra, '--', url]); // el "--" evita que el link se lea como opción
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        if (e.friendly) throw e; // timeout u otros: no reintentar
        const msg = (e.stderr || '').toLowerCase();
        const impersonationUnavailable = extra.length && (msg.includes('impersonate') || msg.includes('curl_cffi') || msg.includes('curl-cffi'));
        if (!impersonationUnavailable && extra.length === 0) throw e;
        // con impersonación disponible pero falló por otra cosa, igual probamos sin ella
      }
    }
    if (lastErr) throw lastErr;

    const file = fs.readdirSync(dir).find((f) => f.startsWith('video.'));
    if (!file) throw Object.assign(new Error('sin archivo ' + stderr), { friendly: '⚠️ No encontré un video en ese link (¿es una publicación de fotos?).' });
    return fs.readFileSync(path.join(dir, file));
  } catch (e) {
    if (!e.friendly) {
      const s = (e.stderr || e.message || '').toLowerCase();
      if (s.includes('private') || s.includes('login')) e.friendly = '⚠️ Ese video es privado o necesita iniciar sesión.';
      else if (s.includes('larger than max-filesize') || s.includes('max-filesize')) e.friendly = '⚠️ El video es muy pesado (máx 50 MB).';
      else if (s.includes('unexpected response from webpage') || s.includes('unable to extract webpage') || s.includes('403') || s.includes('captcha')) e.friendly = '⚠️ TikTok bloqueó la descarga. Actualiza yt-dlp (*yt-dlp -U* o *pip install -U yt-dlp*) y reinicia el bot. Si sigue, mira la sección TikTok del README.';
      else if (s.includes('unsupported url') || s.includes('no video') || s.includes('unable to extract')) e.friendly = '⚠️ No pude sacar el video de ese link. Revisa que sea una publicación pública de TikTok.';
      else e.friendly = '⚠️ No pude descargar ese video. Intenta de nuevo en un momento.';
    }
    throw e;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { downloadTikTok, extractUrl, isTikTokUrl, findYtDlp, pickBest };
