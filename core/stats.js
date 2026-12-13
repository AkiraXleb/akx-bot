// Contadores por chat (stickers hechos, descargas...) guardados en data/stats.json
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'stats.json');
let stats = {};
try { stats = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
let timer = null;

function save() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify(stats));
    } catch {}
  }, 2000);
  timer.unref?.();
}

function inc(jid, key, n = 1) {
  if (process.env.NODE_TEST_CONTEXT) return; // las pruebas no ensucian data/
  for (const k of [jid, '_total']) {
    stats[k] = stats[k] || {};
    stats[k][key] = (stats[k][key] || 0) + n;
  }
  save();
}

const get = (jid) => ({ ...(stats[jid] || {}) });
const total = () => ({ ...(stats._total || {}) });

module.exports = { inc, get, total };
