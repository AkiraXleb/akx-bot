// Entender pedidos escritos con palabras, SIN IA: reglas por palabras clave (español e inglés)
// + qué archivo o link hay → un comando del bot.
//   "pásalo a sticker" + video      → .s
//   "hazlo redondo" + foto           → .s circulo
//   "solo el audio" + video          → .mp3
//   "descarga esto https://tiktok…"  → .dl <link>
// Es rápido y no necesita nada extra (sirve en Termux). Si no está seguro, devuelve null.
const { platformOf } = require('../lib/downloader');

// minúsculas y sin tildes: "Pásalo" → "pasalo"
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const has = (t, re) => re.test(t);

const W = {
  sticker: /\b(stickers?|stiker|stikers|estiker|estiquer|figurita)\b/,
  audio: /\b(mp3|audio|cancion|musica|song|music|sonido|sound)\b/,
  mute: /\b(sin sonido|sin audio|mudo|mute|muted|without sound|no sound)\b/,
  download: /\b(descarga\w*|descargar|bajal[oa]|bajar|baja|download|guardal[oa]|save it)\b/,
  photo: /\b(foto|imagen|png|picture|photo|image)\b/,
  doc: /\b(documento|document|como archivo|as a file)\b/,
};
// Efectos de sticker: las palabras "fuertes" bastan solas ("hazlo redondo" + video → sticker redondo)
const STICKER_FX = [
  [/\b(circulo|redondo|round|circle)\b/, 'circulo', true],
  [/\b(boomerang|bumeran)\b/, 'boomerang', true],
  [/\b(reversa|al reves|reverse|backwards)\b/, 'reversa', true],
  [/\b(blanco y negro|byn|b&w|black and white|grayscale)\b/, 'byn', true],
  [/\b(rapido|fast|acelerado)\b/, 'rapido', false],
  [/\b(lento|slow|camara lenta|slow motion)\b/, 'lento', false],
];
const VOICE_FX = [
  [/\b(ardilla|chipmunk)\b/, 'ardilla'],
  [/\b(robot)\b/, 'robot'],
  [/\b(grave|deep|monstruo|monster)\b/, 'grave'],
  [/\b(eco|echo)\b/, 'eco'],
];

const join = (...xs) => xs.filter(Boolean).join(' ').trim();

/**
 * text:  lo que escribió la persona (sin punto)
 * media: el tipo de archivo que hay (en el mensaje, el citado o el último menú): 'videoMessage' | 'imageMessage' |
 *        'audioMessage' | 'stickerMessage' | null
 * url:   un link que venga en el mensaje (o en el citado)
 * Devuelve { command, args } o null.
 */
function detect({ text, media = null, url = null }) {
  const t = norm(text);
  if (!t.trim()) return null;
  const doc = has(t, W.doc) ? 'doc' : '';
  const fx = STICKER_FX.filter(([re]) => has(t, re));
  const fxArgs = fx.map(([, a]) => a);
  const strongFx = fx.some(([, , strong]) => strong);
  const mute = has(t, W.mute);
  const wantsSticker = has(t, W.sticker);
  const wantsAudio = has(t, W.audio) && !mute;
  const voice = (VOICE_FX.find(([re]) => has(t, re)) || [])[1];

  // Un link de TikTok/YouTube/Instagram/X
  if (url && platformOf(url)) {
    if (wantsSticker || strongFx) return { command: 'dl', args: join(url, 's', ...fxArgs, mute && 'mudo') };
    if (wantsAudio) return { command: 'dl', args: join('mp3', url, doc) };
    if (has(t, W.download)) return { command: 'dl', args: join(url, doc) };
    return null;
  }

  if (media === 'videoMessage' || media === 'imageMessage') {
    if (voice && media === 'videoMessage' && !wantsSticker) return { command: 'efecto', args: join(voice, doc) };
    if (wantsSticker || strongFx) {
      // a una foto le sirven los efectos de imagen; a un video, todos
      const ok = media === 'imageMessage' ? fxArgs.filter((a) => a === 'circulo' || a === 'byn') : fxArgs;
      return { command: 's', args: join(...ok, mute && media === 'videoMessage' && 'mudo') };
    }
    if (wantsAudio && media === 'videoMessage') return { command: 'mp3', args: doc };
    return null;
  }
  if (media === 'audioMessage') {
    if (voice) return { command: 'efecto', args: join(voice, doc) };
    if (wantsAudio) return { command: 'mp3', args: doc };
    return null;
  }
  if (media === 'stickerMessage') {
    if (has(t, W.photo)) return { command: 'img', args: doc };
    if (wantsAudio) return { command: 'mp3', args: doc };
    return null;
  }
  return null;
}

module.exports = { detect, norm };
