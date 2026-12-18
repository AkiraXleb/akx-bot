// Límite de trabajos pesados por chat (evita que alguien sature el bot con descargas)
const hits = new Map(); // jid -> [timestamps]
let nextCleanup = 0;

// true = puede seguir; false = se pasó del límite en el último minuto
function allow(jid, perMinute, now = Date.now()) {
  if (!perMinute) return true;
  if (now >= nextCleanup) {
    for (const [key, times] of hits) if (now - times.at(-1) >= 60000) hits.delete(key);
    nextCleanup = now + 60000;
  }
  const recent = (hits.get(jid) || []).filter((t) => now - t < 60000);
  if (recent.length >= perMinute) {
    hits.set(jid, recent);
    return false;
  }
  recent.push(now);
  hits.set(jid, recent);
  return true;
}

const reset = () => { hits.clear(); nextCleanup = 0; }; // para las pruebas

module.exports = { allow, reset };
