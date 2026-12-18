// Chats donde el bot está activado con ".akx on" (se guardan para que sobrevivan reinicios)
const path = require('path');
const { readJson, writeJson, isRecord } = require('./json-store');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CHATS_FILE = path.join(DATA_DIR, 'chats.json');

let active = new Set(readJson(CHATS_FILE, [], (v) => Array.isArray(v) && v.every((j) => typeof j === 'string')));

// Idioma de cada chat (".lang en")
const LANGS_FILE = path.join(DATA_DIR, 'langs.json');
let langs = readJson(LANGS_FILE, {}, isRecord);

function updateActive(jid, enabled) {
  const next = new Set(active);
  if (enabled) next.add(jid); else next.delete(jid);
  writeJson(CHATS_FILE, [...next]);
  active = next;
}

// Chats privados
function isPrivateChat(jid) {
  return typeof jid === 'string' && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'));
}

module.exports = {
  isPrivateChat,
  isActive: (jid) => active.has(jid),
  count: () => active.size,
  enable: (jid) => updateActive(jid, true),
  disable: (jid) => updateActive(jid, false),
  getLang: (jid) => langs[jid] || null,
  setLang: (jid, lang) => {
    const next = { ...langs, [jid]: lang };
    writeJson(LANGS_FILE, next);
    langs = next;
  },
};
