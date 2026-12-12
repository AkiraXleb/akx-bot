// Carga automática de comandos: cada archivo de commands/ es un comando.
//
// Un comando es un módulo así (ver commands/_plantilla.js.txt):
//   module.exports = {
//     name: 'hola',               // se usa como ".hola"
//     aliases: ['hi'],            // opcional: otros nombres
//     summary: '*.hola* → saluda',// una línea para la ayuda general
//     help: 'texto largo',        // opcional: se muestra con ".hola ayuda"
//     always: false,              // true = funciona aunque el bot esté apagado en el chat
//     async run(ctx) { ... },
//   };
const fs = require('fs');
const path = require('path');

function loadCommands(dir = path.join(__dirname, '..', 'commands')) {
  const map = new Map();
  const list = [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
  for (const f of files) {
    try {
      const c = require(path.join(dir, f));
      if (!c || typeof c.name !== 'string' || typeof c.run !== 'function') throw new Error('le falta "name" o "run"');
      const names = [c.name, ...(c.aliases || [])].map((n) => n.toLowerCase());
      for (const n of names) {
        if (map.has(n)) throw new Error(`el nombre ".${n}" ya lo usa otro comando`);
      }
      names.forEach((n) => map.set(n, c));
      list.push(c);
    } catch (e) {
      console.error(`⚠️ No pude cargar commands/${f}: ${e.message}`);
    }
  }
  return { map, list };
}

function buildHelp(list, config) {
  const lines = list.filter((c) => c.summary).map((c) => `• ${c.summary}`);
  return `*${config.BOT_NAME}* 🤖\n_Solo funciona en chats privados donde lo activaste._\n\n${lines.join('\n')}\n\nEscribe *.<comando> ayuda* para ver los detalles (por ejemplo *.s ayuda*).`;
}

module.exports = { loadCommands, buildHelp };
