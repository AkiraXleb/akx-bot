// Contadores por chat (stickers hechos, descargas...) guardados en data/stats.json
const path = require('path');
const { readJson, writeJson, isRecord } = require('./json-store');

const FILE = path.join(__dirname, '..', 'data', 'stats.json');
let stats = readJson(FILE, {}, isRecord);
let timer = null;
let dirty = false;

function save() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    try {
      flush();
    } catch (e) {
      console.error('⚠️ No pude guardar estadísticas:', e.code || 'error');
    }
  }, 2000);
  timer.unref?.();
}

function flush() {
  if (!dirty) return;
  clearTimeout(timer);
  timer = null;
  writeJson(FILE, stats);
  dirty = false;
}

function inc(jid, key, n = 1) {
  if (process.env.NODE_TEST_CONTEXT) return; // las pruebas no ensucian data/
  for (const k of [jid, '_total']) {
    if (!isRecord(stats[k])) stats[k] = {};
    stats[k][key] = (stats[k][key] || 0) + n;
  }
  dirty = true;
  save();
}

const get = (jid) => ({ ...(stats[jid] || {}) });
const total = () => ({ ...(stats._total || {}) });

module.exports = { inc, get, total, flush };
