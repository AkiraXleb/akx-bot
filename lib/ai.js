// IA local con Ollama (https://ollama.com), por su API en el propio equipo. Apagada por defecto.
// Se activa en config.local.json:  { "ai": { "enabled": true, "url": "http://localhost:11434", "model": "qwen3:4b-instruct" } }
const config = require('../config');

const fail = (code, message) => Object.assign(new Error(message || code), { code });
const base = () => String(config.AI.url || '').replace(/\/+$/, '');
let running = 0;

// Quita el "pensamiento" de los modelos que razonan: <think>…</think> (también si quedó sin cerrar)
function stripThink(text) {
  let s = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (/<\/think>/i.test(s)) s = s.replace(/^[\s\S]*<\/think>/i, ''); // solo el cierre: lo de antes era pensamiento
  if (/<think>/i.test(s)) s = s.replace(/<think>[\s\S]*$/i, '');     // se cortó pensando
  return s.trim();
}

async function call(pathname, body, timeoutMs) {
  let res;
  try {
    res = await fetch(base() + pathname, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw fail(e.name === 'TimeoutError' ? 'AI_TIMEOUT' : 'AI_DOWN', e.message);
  }
  if (!res.ok) throw fail('AI_DOWN', `Ollama respondió ${res.status}`);
  return res.json();
}

// messages: [{ role: 'system'|'user'|'assistant', content }] → texto de la respuesta (sin <think>)
// timeoutMs: tiempo máximo para esta pregunta (si no, el de config.AI)
async function chat(messages, { timeoutMs } = {}) {
  if (!config.AI.enabled) throw fail('AI_OFF', 'IA local apagada');
  if (running >= config.AI.parallel) throw fail('AI_BUSY', 'IA local ocupada');
  running++;
  try {
    const j = await call('/api/chat', {
      model: config.AI.model,
      messages,
      stream: false,
      keep_alive: '30m',     // deja el modelo cargado un rato para que la siguiente respuesta sea rápida
      options: { temperature: 0.3, num_predict: 400 },
    }, timeoutMs || config.AI.timeoutMs);
    return stripThink(j?.message?.content || '');
  } finally { running--; }
}

// ¿Está conectada? → { enabled, url, model, ok, hasModel }
async function status() {
  const out = { enabled: Boolean(config.AI.enabled), url: base(), model: config.AI.model, ok: false, hasModel: false };
  if (!out.enabled) return out;
  try {
    const j = await call('/api/tags', null, 5000);
    out.ok = true;
    const names = (j?.models || []).map((m) => m.name || m.model);
    const want = config.AI.model.includes(':') ? config.AI.model : `${config.AI.model}:latest`;
    out.hasModel = names.includes(config.AI.model) || names.includes(want);
  } catch {}
  return out;
}

module.exports = { chat, status, stripThink };
