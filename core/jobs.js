// Trabajos pesados (stickers, descargas, conversiones): una cola con un máximo de trabajos a la vez.
// Así un celular con Termux no se ahoga si llegan muchos pedidos juntos, y cada uno sabe cuántos tiene delante.
// También sirve para no reiniciar el bot (actualización) a mitad de un trabajo: count() incluye los que esperan.
let running = 0;
const waiting = []; // [{ start, onMove }]
let limit = 2;

function setLimit(n) {
  limit = Math.max(1, Number(n) || 1);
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
}

/**
 * Ejecuta fn cuando haya un lugar libre.
 *   onQueued(pos) → se llama UNA vez si le toca esperar (pos = su puesto en la fila: 1 = el siguiente)
 *   onMove(pos)   → la fila avanzó (pos nuevo)
 *   onStart()     → empezó (solo si tuvo que esperar)
 */
function run(fn, { onQueued, onMove, onStart } = {}) {
  return new Promise((resolve, reject) => {
    let queued = false;
    const start = () => {
      if (queued) { try { onStart?.(); } catch {} }
      Promise.resolve()
        .then(fn)
        .then(resolve, reject)
        .finally(() => { running--; next(); });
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

async function waitIdle() {
  while (running + waiting.length > 0) await new Promise((r) => setTimeout(r, 3000));
}

module.exports = {
  run, tracked, waitIdle, setLimit,
  count: () => running + waiting.length,
  status: () => ({ running, waiting: waiting.length, limit }),
};
