// Conversión de video -> sticker con ffmpeg
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Busca ffmpeg: el de FFMPEG_PATH, el incluido con npm (ffmpeg-static) o el instalado en el sistema
// (en Termux: "pkg install ffmpeg"). Prefiere uno que sepa escribir texto (filtro drawtext, para .meme y .ttp):
// el ffmpeg-static de Linux no lo trae, el de Windows sí.
function ffmpegFilters(cmd) {
  try {
    const r = spawnSync(cmd, ['-hide_banner', '-filters'], { encoding: 'utf8', timeout: 15000, windowsHide: true });
    return r.status === 0 ? r.stdout || '' : null;
  } catch {
    return null;
  }
}

function findFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const candidates = [];
  try {
    const p = require('ffmpeg-static');
    if (p && fs.existsSync(p)) candidates.push(p);
  } catch {}
  candidates.push('ffmpeg');
  const working = candidates.map((c) => ({ c, filters: ffmpegFilters(c) })).filter((x) => x.filters !== null);
  const withText = working.find((x) => /\bdrawtext\b/.test(x.filters));
  if (withText) return withText.c;
  if (working.length) return working[0].c;
  throw new Error('No encontré ffmpeg. En Termux instálalo con: pkg install ffmpeg');
}
const ffmpegPath = findFfmpeg();

const MAX_WEBP_BYTES = 500 * 1024; // límite práctico de WhatsApp para stickers animados

function runFfmpeg(args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true, ...(cwd ? { cwd } : {}) });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      if (code === 0) return resolve();
      const e = new Error(err || `ffmpeg salió con código ${code}`);
      if (/No such filter: 'drawtext'/.test(err)) e.i18n = 'err.NO_DRAWTEXT'; // este ffmpeg no sabe escribir texto
      reject(e);
    });
  });
}

// mode: 'crop' (llena el cuadro recortando) | 'fit' (cabe entero con bordes)
// px, py: qué parte de la imagen se queda al recortar (0 = izquierda/arriba, 0.5 = centro, 1 = derecha/abajo)
function squareFilter(mode, padColor, px = 0.5, py = 0.5) {
  if (mode === 'fit') {
    return `scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=${padColor}`;
  }
  const fx = Math.min(Math.max(Number(px), 0), 1), fy = Math.min(Math.max(Number(py), 0), 1);
  return `scale=512:512:force_original_aspect_ratio=increase,crop=512:512:(iw-ow)*${fx}:(ih-oh)*${fy}`;
}


const FONT = path.join(__dirname, '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');
const MASK = path.join(__dirname, '..', 'assets', 'circle-mask.png');

// Parte un texto en líneas cortas para que quepa en el sticker
function wrap(text, max = 14, maxLines = 4) {
  // las palabras muy largas se parten en trozos
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ')
    .flatMap((w) => (w.length > max ? w.match(new RegExp(`.{1,${max}}`, 'gu')) : [w]));
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines).map((l) => (l.length > max + 6 ? l.slice(0, max + 5) + '…' : l));
}

// drawtext para varias líneas. Escribe cada línea en un archivo del directorio de trabajo (sin problemas de comillas)
// y usa la fuente copiada ahí, así las rutas no llevan ":" (Windows) ni caracteres raros.
function textFilters(dir, lines, { place = 'center', size = 64, color = 'white', border = 4 } = {}) {
  if (!lines.length) return [];
  if (!fs.existsSync(path.join(dir, 'font.ttf'))) fs.copyFileSync(FONT, path.join(dir, 'font.ttf'));
  // que la línea más larga quepa en 480 px (la fuente mide ~0.7 del tamaño por letra)
  const longest = Math.max(...lines.map((l) => l.length));
  size = Math.max(28, Math.min(size, Math.floor(480 / (longest * 0.7))));
  const lh = Math.round(size * 1.15);
  const block = lh * lines.length;
  const top = place === 'top' ? 18 : place === 'bottom' ? 512 - 18 - block : Math.round((512 - block) / 2);
  return lines.map((line, i) => {
    const f = `t${place}${i}.txt`;
    fs.writeFileSync(path.join(dir, f), line);
    return `drawtext=fontfile=font.ttf:textfile=${f}:fontsize=${size}:fontcolor=${color}:borderw=${border}:bordercolor=black:x=(w-text_w)/2:y=${top + i * lh}`;
  });
}

// Efectos de video para el sticker. o: { speed, reverse, boomerang, gray, circle, top, bottom }
// Devuelve los argumentos de ffmpeg: entradas extra (la máscara del círculo) y el -filter_complex.
function videoGraph(o, dir, square, fps) {
  const pre = [];
  if (o.speed && o.speed !== 1) pre.push(`setpts=PTS/${o.speed}`);
  if (fps) pre.push(`fps=${fps}`);
  pre.push(square);
  if (o.gray) pre.push('hue=s=0');
  pre.push('format=rgba');
  let g = `[0:v]${pre.join(',')}`;
  const inputs = [];
  if (o.circle) {
    // círculo con una máscara en PNG (funciona en cualquier ffmpeg, también en Windows)
    fs.copyFileSync(MASK, path.join(dir, 'mask.png'));
    inputs.push('-i', 'mask.png');
    g += '[v];[1:v]format=gray,scale=512:512[m];[v][m]alphamerge';
  }
  const size = (t) => (t.length > 40 ? 44 : t.length > 20 ? 54 : 64);
  const text = [];
  if (o.top) text.push(...textFilters(dir, wrap(o.top, 16, 2), { place: 'top', size: size(o.top) }));
  if (o.bottom) text.push(...textFilters(dir, wrap(o.bottom, 16, 2), { place: 'bottom', size: size(o.bottom) }));
  if (text.length) g += ',' + text.join(',');
  if (o.reverse) g += ',reverse';
  if (o.boomerang) g += ',split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0';
  g += '[out]';
  return { inputs, filter: ['-filter_complex', g, '-map', '[out]'] };
}

function audioChain(o) {
  const f = [];
  if (o.speed && o.speed !== 1) f.push(`atempo=${o.speed}`);
  let chain = f.join(',');
  if (o.reverse) chain = chain ? chain + ',areverse' : 'areverse';
  if (o.boomerang) chain = (chain ? chain + ',' : '') + 'asplit[a][b];[b]areverse[r];[a][r]concat=n=2:v=0:a=1';
  return chain;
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
async function toSoundStickerMp4(input, output, { mode = 'crop', start = 0, duration = 10, px, py } = {}) {
  await runFfmpeg([
    ...trimArgs(start, duration),
    '-i', input,
    '-vf', `${squareFilter(mode, 'black', px, py)},fps=30,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-profile:v', 'baseline',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
    '-movflags', '+faststart',
    output,
  ]);
}

// FPS del video original (para no subirlo artificialmente)
function sourceFps(input) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-i', input], { windowsHide: true });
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
async function toAnimatedWebp(input, output, opts = {}) {
  const { mode = 'crop', start = 0, duration = 6, hd = false, px, py } = opts;
  const dir = path.dirname(output);
  const inputSeconds = duration * (opts.speed || 1); // con velocidad x2 se leen el doble de segundos del original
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
    const vg = videoGraph(opts, dir, squareFilter(mode, '0x00000000', px, py), t.fps);
    await runFfmpeg([
      ...trimArgs(start, inputSeconds),
      '-i', input,
      ...vg.inputs,
      ...vg.filter,
      '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(t.q), '-preset', 'picture',
      '-compression_level', '4', '-loop', '0', '-an', '-fps_mode', 'passthrough',
      output,
    ], dir);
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
async function toOggOpus(input, output, opts = {}) {
  const { start = 0, duration = 6 } = opts;
  const af = audioChain(opts);
  try {
    await runFfmpeg([
      ...trimArgs(start, duration * (opts.speed || 1)),
      '-i', input,
      '-vn', '-map', '0:a:0',
      ...(af ? ['-af', af] : []),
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
  // más largo no cabe en los 500 KB del sticker; el boomerang dura el doble, así que se usa la mitad
  const base = Math.min(opts.duration ?? 5, opts.boomerang ? 4 : 10);
  const seconds = opts.boomerang ? base * 2 : base;
  try {
    fs.writeFileSync(input, videoBuffer);
    const o = { ...opts, duration: base };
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

/**
 * Imagen -> sticker estático (WebP 512x512, bajo ~100 KB como pide WhatsApp).
 */
async function imageToStaticWebp(imageBuffer, opts = {}) {
  const { mode = 'crop', px, py } = opts;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akximg-'));
  const input = path.join(dir, 'in');
  const output = path.join(dir, 'out.webp');
  try {
    fs.writeFileSync(input, imageBuffer);
    for (const q of [80, 65, 50, 35]) {
      const vg = videoGraph({ ...opts, reverse: false, boomerang: false, speed: 1 }, dir, squareFilter(mode, '0x00000000', px, py));
      await runFfmpeg(['-i', input, ...vg.inputs, ...vg.filter, '-frames:v', '1',
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(q), '-preset', 'picture', output], dir);
      if (fs.statSync(output).size <= 100 * 1024) break;
    }
    return fs.readFileSync(output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Sticker (WebP) -> PNG. Solo stickers estáticos: ffmpeg no lee los WebP animados.
 */
async function stickerToPng(webpBuffer) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxpng-'));
  try {
    fs.writeFileSync(path.join(dir, 'in.webp'), webpBuffer);
    await runFfmpeg(['-i', path.join(dir, 'in.webp'), '-frames:v', '1', path.join(dir, 'out.png')]);
    return fs.readFileSync(path.join(dir, 'out.png'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Cualquier audio o video -> MP3. Devuelve null si no tiene audio.
 */
async function toMp3(buffer) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxmp3-'));
  try {
    fs.writeFileSync(path.join(dir, 'in'), buffer);
    try {
      await runFfmpeg(['-i', path.join(dir, 'in'), '-vn', '-map', '0:a:0', '-c:a', 'libmp3lame', '-q:a', '4', path.join(dir, 'out.mp3')]);
    } catch {
      return null;
    }
    return fs.readFileSync(path.join(dir, 'out.mp3'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Sticker solo de texto. animated = colores que van cambiando (tipo "attp").
 */
async function textSticker(text, { animated = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxttp-'));
  const output = path.join(dir, 'out.webp');
  try {
    const len = text.length;
    const lines = wrap(text, len > 60 ? 16 : len > 25 ? 12 : 9, 5);
    const size = lines.length >= 5 ? 66 : lines.length >= 4 ? 78 : lines.length === 3 ? 92 : lines.length === 2 ? 104 : Math.min(130, Math.floor(900 / Math.max(lines[0].length, 4)));
    const draw = textFilters(dir, lines, { size, color: animated ? 'red' : 'white', border: 6 });
    const src = ['-f', 'lavfi', '-i', `color=c=black@0.0:s=512x512:r=15${animated ? ':d=2' : ''},format=rgba`];
    const vf = [...draw, ...(animated ? ['hue=h=t*180'] : [])].join(',');
    if (animated) {
      await runFfmpeg([...src, '-vf', vf, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '60', '-loop', '0', '-an', output], dir);
    } else {
      await runFfmpeg([...src, '-frames:v', '1', '-vf', vf, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', output], dir);
    }
    return fs.readFileSync(output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Efectos de voz: devuelven el filtro de audio de ffmpeg
const VOICE_FX = {
  ardilla: 'asetrate=48000*1.5,aresample=48000,atempo=0.85',
  grave: 'asetrate=48000*0.72,aresample=48000,atempo=1.2',
  robot: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
  eco: 'aecho=0.8:0.85:300|600:0.4|0.25',
  reversa: 'areverse',
  rapido: 'atempo=1.6',
  lento: 'atempo=0.7',
  radio: 'highpass=f=500,lowpass=f=3000,volume=1.6',
  estadio: 'aecho=0.8:0.9:60|120|180:0.5|0.4|0.3',
};

/**
 * Cualquier audio o video -> nota de voz (Ogg/Opus) con un efecto. null si no tiene audio.
 */
async function voiceEffect(buffer, fx) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxfx-'));
  try {
    fs.writeFileSync(path.join(dir, 'in'), buffer);
    const out = path.join(dir, 'out.ogg');
    try {
      await runFfmpeg(['-t', '180', '-i', path.join(dir, 'in'), '-vn', '-map', '0:a:0', '-af', `aresample=48000,${VOICE_FX[fx]}`,
        '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000', out]);
    } catch {
      return null;
    }
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { textSticker, voiceEffect, VOICE_FX, wrap, convert, imageToStaticWebp, stickerToPng, toMp3, toSoundStickerMp4, toAnimatedWebp, toOggOpus, ffmpegPath };
