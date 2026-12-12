// Límite de trabajos pesados por chat (evita que alguien sature el bot con descargas)
const hits = new Map(); // jid -> [timestamps]

// true = puede seguir; false = se pasó del límite en el último minuto
function allow(jid, perMinute, now = Date.now()) {
  if (!perMinute) return true;
  const recent = (hits.get(jid) || []).filter((t) => now - t < 60000);
  if (recent.length >= perMinute) {
    hits.set(jid, recent);
    return false;
  }
  recent.push(now);
  hits.set(jid, recent);
  return true;
}

const reset = () => hits.clear(); // para las pruebas

module.exports = { allow, reset };
