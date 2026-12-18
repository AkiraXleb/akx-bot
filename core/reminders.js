// Recordatorios (".recuerda 30m sacar la ropa"). Se guardan en data/reminders.json para sobrevivir reinicios.
const path = require('path');
const { randomUUID, createHash } = require('crypto');
const { readJson, writeJson } = require('./json-store');

const FILE = path.join(__dirname, '..', 'data', 'reminders.json');
const MAX_PER_CHAT = 20;
let list = readJson(FILE, [], (v) => Array.isArray(v)).filter((r) =>
  r && typeof r.id === 'string' && typeof r.jid === 'string' && Number.isFinite(r.at) && typeof r.text === 'string');

function save(next) {
  if (!process.env.NODE_TEST_CONTEXT) writeJson(FILE, next);
  list = next;
}

// "30m", "2h", "1d", "90s", "1h30m" → milisegundos (null si no se entiende)
function parseDelay(s) {
  const x = String(s || '').toLowerCase();
  if (!/^(\d+(d|h|m|min|s|seg))+$/.test(x)) return null;
  let ms = 0;
  for (const [, n, u] of x.matchAll(/(\d+)(d|h|min|m|seg|s)/g)) {
    ms += Number(n) * ({ d: 86400, h: 3600, min: 60, m: 60, seg: 1, s: 1 }[u]) * 1000;
  }
  return ms > 0 ? ms : null;
}

function add(jid, at, text, label = text) {
  if (list.filter((r) => r.jid === jid).length >= MAX_PER_CHAT) return false;
  save([...list, { id: randomUUID(), jid, at, text, label }]);
  return true;
}

const ofChat = (jid) => list.filter((r) => r.jid === jid).sort((a, b) => a.at - b.at);

function remove(jid, index) {
  const mine = ofChat(jid);
  const r = mine[index];
  if (!r) return null;
  save(list.filter((x) => x.id !== r.id));
  return r;
}

// Revisa cada 15 s y manda los que ya vencieron. getSock() devuelve la conexión actual.
let loop = null;
let delivering = false;
async function deliverDue(getSock, format, canSend, now = Date.now()) {
  if (delivering) return;
  delivering = true;
  try {
    const due = list.filter((r) => r.at <= now).sort((a, b) => a.at - b.at);
    for (const r of due) {
      if (!canSend(r.jid) || !list.some((x) => x.id === r.id)) continue;
      const sock = getSock();
      if (!sock) break;
      try {
        // Se reutiliza el mismo ID si la conexión cae al confirmar el envío.
        const messageId = '3EB0' + createHash('sha256').update(r.id).digest('hex').slice(0, 18).toUpperCase();
        await sock.sendMessage(r.jid, { text: format(r) }, { messageId });
      } catch {
        continue;
      }
      const next = list.filter((x) => x.id !== r.id);
      try { save(next); } catch (e) {
        // No volver a enviarlo durante este proceso si falló solo el guardado.
        list = next;
        console.error('⚠️ No pude guardar el recordatorio enviado:', e.code || 'error');
      }
    }
  } finally { delivering = false; }
}

function start(getSock, format, canSend) {
  if (loop) return;
  loop = setInterval(() => {
    deliverDue(getSock, format, canSend).catch((e) => console.error('⚠️ Recordatorios:', e.message));
  }, 15000);
  loop.unref?.();
}

module.exports = { parseDelay, add, ofChat, remove, start, deliverDue, MAX_PER_CHAT };
