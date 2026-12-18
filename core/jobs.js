// Trabajos pesados (stickers, descargas, conversiones): una cola con un máximo de trabajos a la vez.
// Así un celular con Termux no se ahoga si llegan muchos pedidos juntos, y cada uno sabe cuántos tiene delante.
// También sirve para no reiniciar el bot (actualización) a mitad de un trabajo: count() incluye los que esperan.
let running = 0;
const waiting = []; // [{ start, onMove }]
let limit = 2;
let maxWaiting = 24;
let accepting = true;
const idle = new Set();

function setLimit(n, queueLimit = maxWaiting) {
  limit = Math.max(1, Math.floor(Number(n) || 1));
  maxWaiting = Math.max(0, Math.floor(Number(queueLimit) || 0));
  next();
}

function next() {
  const before = waiting.length;
  while (running < limit && waiting.length) {
    const w = waiting.shift();
    running++;
    w.start();
  }
  // si la fila avanzó, avisa a cada uno de los que siguen esperando cuántos tiene delante
  if (waiting.length !== before) waiting.forEach((w, i) => { try { w.onMove?.(i + 1); } catch {} });
  if (!running && !waiting.length) {
    for (const resolve of idle) resolve();
    idle.clear();
  }
}

/**
 * Ejecuta fn cuando haya un lugar libre.
 *   onQueued(pos) → se llama UNA vez si le toca esperar (pos = su puesto en la fila: 1 = el siguiente)
 *   onMove(pos)   → la fila avanzó (pos nuevo)
 *   onStart()     → empezó (solo si tuvo que esperar)
 */
function run(fn, { onQueued, onMove, onStart } = {}) {
  if (!accepting || (running >= limit && waiting.length >= maxWaiting)) {
    return Promise.reject(Object.assign(new Error('La fila no admite más trabajos'), { i18n: 'queue.full' }));
  }
  return new Promise((resolve, reject) => {
    let queued = false;
    const start = () => {
      if (queued) { try { onStart?.(); } catch {} }
      Promise.resolve()
        .then(fn)
        .then(
          (value) => { running--; next(); resolve(value); },
          (error) => { running--; next(); reject(error); }
        );
    };
    if (running < limit && !waiting.length) {
      running++;
      start();
    } else {
      queued = true;
      waiting.push({ start, onMove });
      try { onQueued?.(waiting.length); } catch {}
    }
  });
}

// Sin avisos (compatibilidad con el ctx.tracked de antes)
const tracked = (fn) => run(fn);

function waitIdle() {
  if (!running && !waiting.length) return Promise.resolve();
  return new Promise((resolve) => idle.add(resolve));
}

module.exports = {
  run, tracked, waitIdle, setLimit,
  pause: () => { accepting = false; },
  resume: () => { accepting = true; },
  count: () => running + waiting.length,
  status: () => ({ running, waiting: waiting.length, limit }),
};
