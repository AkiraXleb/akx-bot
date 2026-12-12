// Trabajos en curso (para no reiniciar el bot a mitad de un sticker o una descarga)
let active = 0;

async function tracked(fn) {
  active++;
  try { return await fn(); } finally { active--; }
}

async function waitIdle() {
  while (active > 0) await new Promise((r) => setTimeout(r, 3000));
}

module.exports = { tracked, waitIdle, count: () => active };
