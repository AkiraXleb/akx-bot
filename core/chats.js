// Chats donde el bot está activado con ".akx on" (se guardan para que sobrevivan reinicios)
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CHATS_FILE = path.join(DATA_DIR, 'chats.json');

let active = new Set();
try { active = new Set(JSON.parse(fs.readFileSync(CHATS_FILE, 'utf8'))); } catch {}

// Idioma de cada chat (".lang en")
const LANGS_FILE = path.join(DATA_DIR, 'langs.json');
let langs = {};
try { langs = JSON.parse(fs.readFileSync(LANGS_FILE, 'utf8')); } catch {}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CHATS_FILE, JSON.stringify([...active], null, 2));
}

// Solo chats privados. Grupos, comunidades, canales, estados y listas de difusión quedan fuera.
function isPrivateChat(jid) {
  return typeof jid === 'string' && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'));
}

module.exports = {
  isPrivateChat,
  isActive: (jid) => active.has(jid),
  count: () => active.size,
  enable: (jid) => { active.add(jid); save(); },
  disable: (jid) => { active.delete(jid); save(); },
  getLang: (jid) => langs[jid] || null,
  setLang: (jid, lang) => {
    langs[jid] = lang;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LANGS_FILE, JSON.stringify(langs, null, 2));
  },
};
