// Recordatorios (".recuerda 30m sacar la ropa"). Se guardan en data/reminders.json para sobrevivir reinicios.
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'reminders.json');
const MAX_PER_CHAT = 20;
let list = [];
try { list = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}

function save() {
  if (process.env.NODE_TEST_CONTEXT) return;
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
  } catch {}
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
  list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), jid, at, text, label });
  save();
  return true;
}

const ofChat = (jid) => list.filter((r) => r.jid === jid).sort((a, b) => a.at - b.at);

function remove(jid, index) {
  const mine = ofChat(jid);
  const r = mine[index];
  if (!r) return null;
  list = list.filter((x) => x.id !== r.id);
  save();
  return r;
}

// Revisa cada 15 s y manda los que ya vencieron. getSock() devuelve la conexión actual.
let loop = null;
function start(getSock, format) {
  if (loop) return;
  loop = setInterval(async () => {
    const now = Date.now();
    const due = list.filter((r) => r.at <= now);
    if (!due.length) return;
    const sock = getSock();
    if (!sock) return;
    for (const r of due) {
      try {
        await sock.sendMessage(r.jid, { text: format(r) });
        list = list.filter((x) => x.id !== r.id);
      } catch {}
    }
    save();
  }, 15000);
  loop.unref?.();
}

module.exports = { parseDelay, add, ofChat, remove, start, MAX_PER_CHAT };
