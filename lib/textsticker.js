// Stickers de puro texto: .ttp (quieto) y .attp (animado, con estilos). Todo con ffmpeg.
// Se trabaja en una carpeta temporal: cada línea va en su propio archivo de texto y la fuente se copia ahí,
// así los filtros solo llevan nombres relativos (sin ":" de rutas de Windows ni comillas raras).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { wrap, runFfmpeg, ffmpegPath, ffmpegFilters, FONT, MAX_WEBP_BYTES } = require('./converter');

const SIZE = 512;

// Estilos de .attp. key: el nombre que se muestra en cada idioma. names: cómo se pueden escribir (en minúsculas y
// sin tildes). needs: filtros de ffmpeg que hacen falta sí o sí (si el ffmpeg no los tiene, se usa un estilo simple
// en vez de fallar). heavy: pesan más (empiezan con menos fotogramas).
const STYLES = {
  escribir: { key: { es: 'escribir', en: 'type' }, names: ['escribir', 'escribe', 'escribiendo', 'maquina', 'type', 'typing', 'typewriter'], emoji: '⌨️', needs: [] },
  tambalear: { key: { es: 'tambalear', en: 'wobble' }, names: ['tambalear', 'tambalea', 'tambaleo', 'wobble'], emoji: '〰️', needs: [] },
  neon: { key: { es: 'neon', en: 'neon' }, names: ['neon'], emoji: '💡', needs: ['split', 'overlay'], heavy: true },
  arcoiris: { key: { es: 'arcoiris', en: 'rainbow' }, names: ['arcoiris', 'rainbow', 'colores', 'colors'], emoji: '🌈', needs: ['hue'] },
  latido: { key: { es: 'latido', en: 'pulse' }, names: ['latido', 'latir', 'pulso', 'pulse', 'beat', 'heartbeat'], emoji: '💓', needs: [] },
  rebote: { key: { es: 'rebote', en: 'bounce' }, names: ['rebote', 'rebotar', 'rebota', 'bounce'], emoji: '🏀', needs: [] },
  temblor: { key: { es: 'temblor', en: 'shake' }, names: ['temblor', 'temblar', 'tiembla', 'shake'], emoji: '📳', needs: [] },
  glitch: { key: { es: 'glitch', en: 'glitch' }, names: ['glitch', 'falla'], emoji: '📺', needs: ['split', 'crop', 'overlay'] },
  fuego: { key: { es: 'fuego', en: 'fire' }, names: ['fuego', 'fire', 'llamas', 'flames'], emoji: '🔥', needs: ['geq', 'alphamerge', 'overlay', 'scale'], heavy: true },
  aparecer: { key: { es: 'aparecer', en: 'fade' }, names: ['aparecer', 'aparece', 'fade', 'fundido'], emoji: '🌫️', needs: [] },
};
const STYLE_IDS = Object.keys(STYLES);
const DEFAULT_STYLE = 'arcoiris';

// minúsculas y sin tildes: "Neón" → "neon"
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// "neón" / "Fire" → id del estilo (o null)
function styleOf(word) {
  const w = norm(word).trim();
  return STYLE_IDS.find((id) => STYLES[id].names.includes(w)) || null;
}

// ".attp neon Hola" → { style: 'neon', text: 'Hola' }. También "estilo neon Hola" / "style fire Hi".
// Sin estilo al principio → { style: null, text: todo }
function splitStyle(args) {
  const words = String(args || '').trim().split(/\s+/).filter(Boolean);
  let i = 0;
  if (words.length > 1 && /^(estilo|style|efecto|effect)$/.test(norm(words[0])) && styleOf(words[1])) i = 1;
  const style = styleOf(words[i] || '');
  return style ? { style, text: words.slice(i + 1).join(' ') } : { style: null, text: words.join(' ') };
}

// Qué filtros tiene este ffmpeg (se pregunta una sola vez)
let available = null;
function availableFilters() {
  if (!available) {
    available = new Set();
    for (const line of String(ffmpegFilters(ffmpegPath) || '').split('\n')) {
      const m = line.match(/^\s*[A-Z.|]{2,3}\s+(\w+)\s/);
      if (m) available.add(m[1]);
    }
  }
  return available;
}

// El estilo que se puede hacer con este ffmpeg: el pedido, o uno simple si le falta algún filtro
function usableStyle(style, filters) {
  const ok = (id) => STYLES[id].needs.every((f) => filters.has(f));
  if (STYLES[style] && ok(style)) return style;
  return ok(DEFAULT_STYLE) ? DEFAULT_STYLE : 'aparecer';
}

// Reparte el texto en líneas y calcula el tamaño de letra (los textos largos se achican solos).
// fit < 1 deja margen para los estilos que mueven o agrandan el texto.
function layout(dir, text, fit = 1) {
  const len = [...text].length;
  // líneas cortas para textos cortos; si no cabe en 5 líneas, se alargan (así no se pierde el final)
  let max = len > 60 ? 16 : len > 25 ? 12 : 9;
  while (max < 24 && wrap(text, max, 99).length > 5) max += 2;
  const lines = wrap(text, max, 5);
  let size = lines.length >= 5 ? 66 : lines.length >= 4 ? 78 : lines.length === 3 ? 92 : lines.length === 2 ? 104
    : Math.min(130, Math.floor(900 / Math.max([...lines[0]].length, 4)));
  const longest = Math.max(...lines.map((l) => [...l].length));
  size = Math.max(26, Math.round(Math.min(size, Math.floor(480 / (longest * 0.7))) * fit));
  const lh = Math.round(size * 1.15);
  const top = Math.round((SIZE - lh * lines.length) / 2);
  if (!fs.existsSync(path.join(dir, 'font.ttf'))) fs.copyFileSync(FONT, path.join(dir, 'font.ttf'));
  const files = lines.map((l, i) => {
    const f = `l${i}.txt`;
    fs.writeFileSync(path.join(dir, f), l);
    return f;
  });
  return { lines, files, size, lh, top, n: lines.length, longest };
}

// Escribe un archivo de texto extra en la carpeta de trabajo (para los pasos de "escribir")
function textFile(dir, name, content) {
  fs.writeFileSync(path.join(dir, name), content);
  return name;
}

// drawtext con las opciones dadas. Las expresiones van entre comillas simples (llevan comas).
// expansion=none: el texto se dibuja tal cual (un "%" no rompe nada).
function drawtext(o) {
  const opts = { fontfile: 'font.ttf', expansion: 'none', ...o };
  return 'drawtext=' + Object.entries(opts).map(([k, v]) => `${k}=${v}`).join(':');
}
const q = (e) => `'${e}'`;
const canvas = (fps, dur, color = 'black') => `color=c=${color}@0.0:s=${SIZE}x${SIZE}:r=${fps}:d=${dur},format=rgba`;
const centerX = '(w-text_w)/2';

// Cada estilo devuelve { dur, graph } donde graph es el -filter_complex completo y termina en [out].
const BUILD = {
  // 🌈 El de siempre: texto rojo cuyo color va dando la vuelta al arcoíris
  arcoiris(dir, text, fps) {
    const L = layout(dir, text);
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: 'red', borderw: 6, bordercolor: 'black', x: centerX, y: L.top + i * L.lh }));
    return { dur: 2, graph: `${canvas(fps, 2)},${draws.join(',')},hue=h=t*180[out]` };
  },

  // ⌨️ Las letras aparecen una por una con un cursor; al final el cursor parpadea
  escribir(dir, text, fps) {
    const L = layout(dir, text, 0.92);
    const CURSOR = '▌';
    // Los pasos: (línea, letras visibles). Si hay muchas letras, se escriben de a varias por paso.
    let steps = [];
    L.lines.forEach((line, j) => {
      const chars = [...line];
      for (let p = j === 0 ? 0 : 1; p <= chars.length; p++) steps.push([j, p]);
    });
    const MAX_STEPS = 34;
    if (steps.length > MAX_STEPS) {
      const last = steps.length - 1;
      steps = Array.from({ length: MAX_STEPS }, (_, k) => steps[Math.round((k * last) / (MAX_STEPS - 1))]);
    }
    const dt = Math.min(0.13, 2 / steps.length);
    const typed = steps.length * dt;
    const dur = Math.min(3, Math.max(2, +(typed + 1).toFixed(2)));
    // Alineado a la izquierda (si no, el texto se correría mientras se escribe)
    const x = Math.max(14, Math.round((SIZE - L.longest * L.size * 0.64) / 2));
    const base = { fontsize: L.size, fontcolor: 'white', borderw: 6, bordercolor: 'black', x };
    const draws = [];
    // líneas ya terminadas: quedan fijas desde que se pasa a la siguiente
    for (let j = 0; j < L.n - 1; j++) {
      const k = steps.findIndex(([line]) => line > j);
      if (k >= 0) draws.push(drawtext({ ...base, textfile: L.files[j], y: L.top + j * L.lh, enable: q(`gte(t,${(k * dt).toFixed(3)})`) }));
    }
    // la línea que se está escribiendo, paso a paso, con el cursor al final
    steps.forEach(([j, p], k) => {
      const f = textFile(dir, `s${k}.txt`, [...L.lines[j]].slice(0, p).join('') + CURSOR);
      draws.push(drawtext({ ...base, textfile: f, y: L.top + j * L.lh, enable: q(`gte(t,${(k * dt).toFixed(3)})*lt(t,${((k + 1) * dt).toFixed(3)})`) }));
    });
    // al final: la última línea completa, con el cursor que parpadea
    const lastY = L.top + (L.n - 1) * L.lh;
    const on = textFile(dir, 'fin1.txt', L.lines[L.n - 1] + CURSOR);
    draws.push(drawtext({ ...base, textfile: on, y: lastY, enable: q(`gte(t,${typed.toFixed(3)})*lt(mod(t,0.6),0.3)`) }));
    draws.push(drawtext({ ...base, textfile: L.files[L.n - 1], y: lastY, enable: q(`gte(t,${typed.toFixed(3)})*gte(mod(t,0.6),0.3)`) }));
    return { dur, graph: `${canvas(fps, dur)},${draws.join(',')}[out]` };
  },

  // 〰️ El texto oscila de lado a lado (y se inclina, si el ffmpeg sabe rotar)
  tambalear(dir, text, fps, filters) {
    const L = layout(dir, text, 0.86);
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: '0xFFD21F', borderw: 6, bordercolor: 'black', x: q(`(w-text_w)/2+18*sin(2*PI*t)`), y: L.top + i * L.lh }));
    const rot = filters.has('rotate') ? `,rotate=a=${q('0.13*sin(2*PI*t)')}:c=none` : '';
    return { dur: 2, graph: `${canvas(fps, 2)},${draws.join(',')}${rot}[out]` };
  },

  // 💡 Tubo de neón: letras con brillo alrededor y un parpadeo de vez en cuando
  neon(dir, text, fps, filters) {
    const L = layout(dir, text, 0.9);
    const glow = '0xFF2FD0';
    const flicker = q('if(between(mod(t,2.5),0.9,0.97)+between(mod(t,2.5),1.08,1.16)+between(mod(t,2.5),1.9,1.95),0.3,1)');
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: '0xFFE6FB', borderw: 4, bordercolor: glow, alpha: flicker, x: centerX, y: L.top + i * L.lh }));
    const blur = (r) => (filters.has('gblur') ? `gblur=sigma=${r}` : filters.has('boxblur') ? `boxblur=${Math.round(r)}:1` : null);
    // el fondo transparente es del mismo color que el brillo, así el desenfoque no oscurece los bordes
    const head = `${canvas(fps, 2.5, glow)},${draws.join(',')}`;
    if (!blur(1)) return { dur: 2.5, graph: `${head}[out]` };
    return {
      dur: 2.5,
      graph: `${head},split=3[a][b][c];[b]${blur(16)},colorchannelmixer=aa=1.6[g1];[c]${blur(5)}[g2];`
        + '[g1][g2]overlay=format=auto[g];[g][a]overlay=format=auto[out]',
    };
  },

  // 💓 Crece y se achica, como un latido
  latido(dir, text, fps) {
    const L = layout(dir, text, 0.84);
    // Un tamaño de letra que cambia en cada fotograma (fontsize con expresión) hace caer a algunos ffmpeg
    // (el 8.0 de Ubuntu). Por eso se dibuja con varios tamaños fijos y en cada momento se muestra el que toca.
    const LEVELS = 7;
    const beat = 'pow(sin(PI*1.5*t),2)'; // de 0 a 1: 3 latidos en 2 s
    const draws = [];
    for (let k = 0; k < LEVELS; k++) {
      const s = 1 + (0.17 * k) / (LEVELS - 1);
      const lo = ((k - 0.5) / (LEVELS - 1)).toFixed(4);
      const hi = ((k + 0.5) / (LEVELS - 1)).toFixed(4);
      const enable = k === 0 ? `lt(${beat},${hi})` : k === LEVELS - 1 ? `gte(${beat},${lo})` : `gte(${beat},${lo})*lt(${beat},${hi})`;
      L.files.forEach((f, i) => draws.push(drawtext({
        textfile: f, fontsize: Math.round(L.size * s), fontcolor: '0xFF4D6D', borderw: 6, bordercolor: 'black',
        x: centerX, y: Math.round(SIZE / 2 + (i - L.n / 2) * L.lh * s), enable: q(enable),
      })));
    }
    return { dur: 2, graph: `${canvas(fps, 2)},${draws.join(',')}[out]` };
  },

  // 🏀 Cae desde arriba y rebota hasta quedar quieto
  rebote(dir, text, fps) {
    const L = layout(dir, text, 0.92);
    const fall = L.top + L.lh * L.n; // empieza fuera del sticker, por arriba
    const off = `-${fall}*abs(cos(PI*1.6*t))*exp(-1.7*t)`;
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: '0x3EC5FF', borderw: 6, bordercolor: 'black', x: centerX, y: q(`${L.top + i * L.lh}${off}`) }));
    return { dur: 2.6, graph: `${canvas(fps, 2.6)},${draws.join(',')}[out]` };
  },

  // 📳 Vibra (todas las líneas juntas)
  temblor(dir, text, fps) {
    const L = layout(dir, text, 0.92);
    const dx = '(6*sin(n*2.1)+4*sin(n*5.7))';
    const dy = '(5*cos(n*1.7)+3*sin(n*4.3))';
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: 'white', borderw: 6, bordercolor: 'black', x: q(`(w-text_w)/2+${dx}`), y: q(`${L.top + i * L.lh}+${dy}`) }));
    return { dur: 2, graph: `${canvas(fps, 2)},${draws.join(',')}[out]` };
  },

  // 📺 Colores RGB separados y saltos de vez en cuando
  glitch(dir, text, fps) {
    const L = layout(dir, text, 0.9);
    const G = 'lt(mod(n*7+3,11),3)'; // fotogramas "con falla"
    const dx = `if(${G},11,3)`;
    const jump = `if(${G},(mod(n*5,7)-3)*7,0)`;
    const draws = [];
    L.files.forEach((f, i) => {
      const y = L.top + i * L.lh;
      const at = (shift) => q(`(w-text_w)/2${shift}+${jump}`);
      draws.push(drawtext({ textfile: f, fontsize: L.size, fontcolor: '0xFF1744', x: at(`-${dx}`), y }));
      draws.push(drawtext({ textfile: f, fontsize: L.size, fontcolor: '0x00E5FF', x: at(`+${dx}`), y }));
      draws.push(drawtext({ textfile: f, fontsize: L.size, fontcolor: 'white', borderw: 3, bordercolor: 'black', x: at(''), y }));
    });
    // una franja del texto se corre hacia el lado en algunos fotogramas
    const bandH = Math.max(18, Math.round(L.lh * 0.45));
    const bandY = Math.round(L.top + L.lh * L.n * 0.45);
    const G2 = 'lt(mod(n*5+1,9),2)';
    return {
      dur: 2,
      // se corta en 3 trozos (arriba, franja, abajo) y se vuelven a pegar en un lienzo limpio: la franja se corre
      // sin dejar una copia debajo
      graph: `${canvas(fps, 2)},${draws.join(',')},split=3[a][b][c];`
        + `[a]crop=${SIZE}:${bandY}:0:0[top];[b]crop=${SIZE}:${bandH}:0:${bandY}[band];`
        + `[c]crop=${SIZE}:${SIZE - bandY - bandH}:0:${bandY + bandH}[bot];`
        + `${canvas(fps, 2)}[base];[base][top]overlay=0:0:format=auto[x1];`
        + `[x1][band]overlay=x=${q(`if(${G2},if(mod(n,2),-26,26),0)`)}:y=${bandY}:format=auto[x2];`
        + `[x2][bot]overlay=0:${bandY + bandH}:format=auto[out]`,
    };
  },

  // 🔥 Letras de fuego: degradado rojo → naranja → amarillo que sube como llamas
  fuego(dir, text, fps, filters) {
    const L = layout(dir, text, 0.94);
    const block = L.lh * L.n;
    // F: 0 arriba (rojo) → 1 abajo (amarillo), con ondas que suben. Se calcula en 128x128 (4 veces más chico,
    // mucho más rápido) y se agranda: el degradado es suave, no se nota.
    const F = `clip((Y*4-${L.top})/${block}+0.18*sin(Y*4/34+4*PI*T)+0.1*sin(X*4/45+2*PI*T),0,1)`;
    const grad = `color=c=black:s=128x128:r=${fps}:d=2,format=rgba,geq=r=255:g=${q(`25+210*${F}`)}:b=${q(`clip((${F}-0.7)*400,0,110)`)}:a=255,scale=${SIZE}:${SIZE}`;
    const mask = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: 'white', x: centerX, y: L.top + i * L.lh }));
    const edge = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: '0x1A0500', borderw: 7, bordercolor: '0x1A0500', x: centerX, y: L.top + i * L.lh }));
    let graph = `${grad}[grad];color=c=black:s=${SIZE}x${SIZE}:r=${fps}:d=2,format=rgba,${mask.join(',')},format=gray[mask];`
      + `[grad][mask]alphamerge[fire];${canvas(fps, 2)},${edge.join(',')}[edge];`;
    if (filters.has('gblur') && filters.has('split')) {
      graph += '[fire]split[f1][f2];[f2]gblur=sigma=9[glow];[glow][edge]overlay=format=auto[e2];[e2][f1]overlay=format=auto[out]';
    } else {
      graph += '[edge][fire]overlay=format=auto[out]';
    }
    return { dur: 2, graph };
  },

  // 🌫️ Las líneas aparecen una tras otra con un fundido, subiendo un poquito
  aparecer(dir, text, fps) {
    const L = layout(dir, text);
    const dur = Math.min(3, Math.max(2.2, +(0.25 + (L.n - 1) * 0.35 + 0.7 + 0.8).toFixed(2)));
    const draws = L.files.map((f, i) => {
      const a = `clip((t-${0.25 + i * 0.35})/0.7,0,1)`;
      return drawtext({ textfile: f, fontsize: L.size, fontcolor: 'white', borderw: 6, bordercolor: 'black', alpha: q(a), x: centerX, y: q(`${L.top + i * L.lh}+22*(1-${a})`) });
    });
    return { dur, graph: `${canvas(fps, dur)},${draws.join(',')}[out]` };
  },
};

// El WebP animado de ffmpeg marca cada fotograma como "mezclar con el anterior": donde el texto se movió y quedó
// transparente se seguiría viendo el fotograma de antes (estelas). Los fotogramas que cubren todo el lienzo se marcan
// "sin mezcla", así cada uno reemplaza al anterior tal cual.
function replaceFrames(webp) {
  const b = Buffer.from(webp);
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return b;
  const u24 = (o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
  let canvasW = 0;
  let canvasH = 0;
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('latin1', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    const d = p + 8;
    if (id === 'VP8X') {
      canvasW = u24(d + 4) + 1;
      canvasH = u24(d + 7) + 1;
    } else if (id === 'ANMF' && d + 16 <= b.length) {
      const full = u24(d) === 0 && u24(d + 3) === 0 && u24(d + 6) + 1 === canvasW && u24(d + 9) + 1 === canvasH;
      if (full) b[d + 15] |= 0x02; // bit "no mezclar"
    }
    p = d + size + (size & 1);
  }
  return b;
}

// Calidades a probar hasta quedar bajo el límite de WhatsApp. alpha: deja la transparencia en menos niveles
// (WebP la guarda sin pérdida y es lo que más pesa; en los bordes de las letras no se nota).
const TRIES = [{ fps: 15, q: 60, alpha: 0 }, { fps: 12, q: 50, alpha: 16 }, { fps: 10, q: 40, alpha: 16 }, { fps: 8, q: 30, alpha: 32 }, { fps: 6, q: 20, alpha: 64 }];

/**
 * Sticker animado de texto con un estilo. Devuelve { webp, style } (style: el que se usó de verdad).
 * filters: los filtros de ffmpeg disponibles (para las pruebas; si no, se preguntan a ffmpeg).
 */
async function animatedText(text, style = DEFAULT_STYLE, { filters = availableFilters() } = {}) {
  const wanted = usableStyle(STYLES[style] ? style : DEFAULT_STYLE, filters);
  const order = [...new Set([wanted, usableStyle(DEFAULT_STYLE, filters)])];
  let lastErr;
  for (const id of order) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxttp-'));
    try {
      let webp = null;
      const lutOk = filters.has('lut');
      for (const tr of TRIES.slice(STYLES[id].heavy ? 1 : 0)) {
        let { graph } = BUILD[id](dir, text, tr.fps, filters);
        if (tr.alpha && lutOk) graph = graph.replace(/\[out\]$/, `,lut=a=${q(`floor(val/${tr.alpha})*${tr.alpha}`)}[out]`);
        await runFfmpeg(['-filter_complex', graph, '-map', '[out]', '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(tr.q),
          '-compression_level', '5', '-loop', '0', '-an', 'out.webp'], dir);
        webp = replaceFrames(fs.readFileSync(path.join(dir, 'out.webp')));
        if (webp.length <= MAX_WEBP_BYTES) break;
      }
      return { webp, style: id };
    } catch (e) {
      if (e.i18n === 'err.FFMPEG_TIMEOUT' || e.i18n === 'err.NO_FFMPEG') throw e;
      lastErr = e; // si un estilo falla en este ffmpeg, se prueba el simple (y queda anotado en el registro)
      console.error(`attp: el estilo ${id} falló en este ffmpeg (${String(e.message || e).split('\n')[0].slice(0, 200)}); uso uno simple`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  throw lastErr;
}

// Sticker de texto quieto (.ttp): letras blancas con borde negro
async function staticText(text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akxttp-'));
  try {
    const L = layout(dir, text);
    const draws = L.files.map((f, i) => drawtext({ textfile: f, fontsize: L.size, fontcolor: 'white', borderw: 6, bordercolor: 'black', x: centerX, y: L.top + i * L.lh }));
    await runFfmpeg(['-filter_complex', `color=c=black@0.0:s=${SIZE}x${SIZE},format=rgba,${draws.join(',')}[out]`, '-map', '[out]',
      '-frames:v', '1', '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', 'out.webp'], dir);
    return fs.readFileSync(path.join(dir, 'out.webp'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Sticker solo de texto. animated: con movimiento (estilo: ver STYLES; sin estilo = arcoíris).
 */
async function textSticker(text, { animated = false, style } = {}) {
  if (!animated) return staticText(text);
  return (await animatedText(text, style)).webp;
}

module.exports = { textSticker, animatedText, staticText, styleOf, splitStyle, norm, STYLES, STYLE_IDS, DEFAULT_STYLE, availableFilters, usableStyle, replaceFrames, _build: BUILD };
