// Conversión de video -> sticker con ffmpeg
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

// En PC usa ffmpeg-static; en el celular (Termux) usa el ffmpeg instalado con "pkg install ffmpeg"
function findFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const p = require('ffmpeg-static');
    if (p && fs.existsSync(p)) return p;
  } catch {}
  try {
    execSync('ffmpeg -version', { stdio: 'ignore' });
    return 'ffmpeg';
  } catch {}
  throw new Error('No encontré ffmpeg. En Termux instálalo con: pkg install ffmpeg');
}
const ffmpegPath = findFfmpeg();

const MAX_WEBP_BYTES = 500 * 1024; // límite práctico de WhatsApp para stickers animados

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err || `ffmpeg salió con código ${code}`))));
  });
}

// mode: 'crop' (llena el cuadro recortando) | 'fit' (cabe entero con bordes)
function squareFilter(mode, padColor) {
  if (mode === 'fit') {
    return `scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=${padColor}`;
  }
  return 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512';
}

function trimArgs(start, duration) {
  const a = [];
  if (start > 0) a.push('-ss', String(start));
  a.push('-t', String(duration));
  return a;
}

/**
 * MP4 cuadrado 512x512 con audio (formato de los stickers con sonido).
 */
async function toSoundStickerMp4(input, output, { mode = 'crop', start = 0, duration = 10 } = {}) {
  await runFfmpeg([
    ...trimArgs(start, duration),
    '-i', input,
    '-vf', `${squareFilter(mode, 'black')},fps=30,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-profile:v', 'baseline',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
    '-movflags', '+faststart',
    output,
  ]);
}

// FPS del video original (para no subirlo artificialmente)
function sourceFps(input) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-i', input]);
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', () => {
      const m = err.match(/(\d+(?:\.\d+)?) fps/);
      resolve(m ? Number(m[1]) : 30);
    });
  });
}

/**
 * Sticker animado .webp (sin sonido), bajo ~500 KB.
 * Prioriza mantener los FPS: primero baja la calidad, y solo al final baja los FPS.
 */
async function toAnimatedWebp(input, output, { mode = 'crop', start = 0, duration = 6, hd = false } = {}) {
  const maxBytes = hd ? 1000 * 1024 : MAX_WEBP_BYTES;
  const src = Math.min(await sourceFps(input), 30);
  const ladder = [
    { fps: 30, q: 60 }, { fps: 30, q: 45 }, { fps: 30, q: 32 }, { fps: 30, q: 22 }, { fps: 30, q: 14 },
    { fps: 24, q: 18 }, { fps: 24, q: 10 }, { fps: 24, q: 5 },
    { fps: 20, q: 8 }, { fps: 20, q: 4 },
    { fps: 15, q: 6 }, { fps: 12, q: 4 }, { fps: 10, q: 2 },
  ];
  // Sin repetir intentos cuando el video original tiene menos FPS
  const seen = new Set();
  const tries = ladder
    .map((t) => ({ fps: Math.min(t.fps, Math.round(src)), q: t.q }))
    .filter((t) => !seen.has(`${t.fps}-${t.q}`) && seen.add(`${t.fps}-${t.q}`));

  for (let i = 0; i < tries.length; i++) {
    const t = tries[i];
    await runFfmpeg([
      ...trimArgs(start, duration),
      '-i', input,
      '-vf', `fps=${t.fps},${squareFilter(mode, '0x00000000')},format=rgba`,
      '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(t.q), '-preset', 'picture',
      '-compression_level', '4', '-loop', '0', '-an', '-fps_mode', 'passthrough',
      output,
    ]);
    const size = fs.statSync(output).size;
    if (size <= maxBytes) return t;
    // Si se pasó por mucho, salta intentos para no demorar tanto en el celular
    if (size > maxBytes * 2.5) i += 3;
    else if (size > maxBytes * 1.6) i += 1;
  }
  return tries[tries.length - 1];
}

/**
 * Audio Ogg/Opus mono 48 kHz (lo que usan los stickers con sonido). null si el video no tiene audio.
 */
async function toOggOpus(input, output, { start = 0, duration = 6 } = {}) {
  try {
    await runFfmpeg([
      ...trimArgs(start, duration),
      '-i', input,
      '-vn', '-map', '0:a:0',
      '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000',
      '-application', 'audio',
      output,
    ]);
    return fs.statSync(output).size > 0;
  } catch {
    return false;
  }
}

/**
 * Convierte un buffer de video y devuelve { webp, ogg, mp4, seconds }.
 * ogg es null si el video no tiene audio; mp4 solo si wantMp4.
 */
async function convert(videoBuffer, opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxsticker-'));
  const input = path.join(dir, 'in.mp4');
  const mp4 = path.join(dir, 'sticker_sonido.mp4');
  const webp = path.join(dir, 'sticker.webp');
  const ogg = path.join(dir, 'sticker.ogg');
  const seconds = Math.min(opts.duration ?? 5, 10); // más largo no cabe en los 500 KB del sticker
  try {
    fs.writeFileSync(input, videoBuffer);
    const o = { ...opts, duration: seconds };
    const quality = await toAnimatedWebp(input, webp, o);
    const hasAudio = await toOggOpus(input, ogg, o);
    if (opts.wantMp4) await toSoundStickerMp4(input, mp4, opts);
    return {
      webp: fs.readFileSync(webp),
      ogg: hasAudio ? fs.readFileSync(ogg) : null,
      mp4: opts.wantMp4 ? fs.readFileSync(mp4) : null,
      seconds,
      fps: quality?.fps,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { convert, toSoundStickerMp4, toAnimatedWebp, toOggOpus, ffmpegPath };
