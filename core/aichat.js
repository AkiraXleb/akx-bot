// Modo conversación con la IA, por chat (".ia on"), y su historial corto. Se guarda en data/ai-chats.json
// (data/ nunca se sube a GitHub). Solo se guardan los últimos mensajes de cada chat.
const path = require('path');
const { readJson, writeJson, isRecord } = require('./json-store');

const FILE = path.join(__dirname, '..', 'data', 'ai-chats.json');
let chats = readJson(FILE, {}, isRecord);

function update(jid, change) {
  const previous = chats[jid];
  const next = { ...chats, [jid]: {
    on: Boolean(previous?.on),
    history: Array.isArray(previous?.history) ? previous.history : [],
    ...change,
  } };
  if (!process.env.NODE_TEST_CONTEXT) writeJson(FILE, next);
  chats = next;
}

const api = {
  isOn: (jid) => Boolean(chats[jid]?.on),
  setOn: (jid, on) => update(jid, { on: Boolean(on) }),
  history: (jid) => Array.isArray(chats[jid]?.history) ? [...chats[jid].history] : [],
  append: (jid, messages, max = 12) => {
    const history = Array.isArray(chats[jid]?.history) ? chats[jid].history : [];
    const added = messages.map(({ role, content }) => ({ role, content: String(content).slice(0, 2000) }));
    update(jid, { history: [...history, ...added].slice(-max) });
  },
  forget: (jid) => { if (chats[jid]) update(jid, { history: [] }); },
  reset: () => { chats = {}; }, // para las pruebas
};
api.push = (jid, role, content, max) => api.append(jid, [{ role, content }], max);
module.exports = api;
