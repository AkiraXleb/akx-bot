// Modo conversación con la IA, por chat (".ia on"), y su historial corto. Se guarda en data/ai-chats.json
// (data/ nunca se sube a GitHub). Solo se guardan los últimos mensajes de cada chat.
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'ai-chats.json');
let chats = {};
try { chats = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
let timer = null;

function save() {
  if (process.env.NODE_TEST_CONTEXT || timer) return; // las pruebas no ensucian data/
  timer = setTimeout(() => {
    timer = null;
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify(chats));
    } catch {}
  }, 1500);
  timer.unref?.();
}

const get = (jid) => (chats[jid] = chats[jid] || { on: false, history: [] });

module.exports = {
  isOn: (jid) => Boolean(chats[jid]?.on),
  setOn: (jid, on) => { get(jid).on = Boolean(on); save(); },
  history: (jid) => [...(chats[jid]?.history || [])],
  push: (jid, role, content, max = 12) => {
    const c = get(jid);
    c.history.push({ role, content: String(content).slice(0, 2000) });
    c.history = c.history.slice(-max);
    save();
  },
  forget: (jid) => { if (chats[jid]) { chats[jid].history = []; save(); } },
  reset: () => { chats = {}; }, // para las pruebas
};
