// Carga automática de comandos: cada archivo de commands/ es un comando.
//
// Un comando es un módulo así (ver commands/_plantilla.js.txt):
//   module.exports = {
//     name: 'hola',               // se usa como ".hola"
//     aliases: ['hi'],            // opcional: otros nombres
//     category: 'other',          // en qué grupo del menú aparece: bot | sticker | download | other
//     i18n: {                     // los textos, en cada idioma (si falta uno se usa español)
//       es: { summary: 'saluda', example: '.hola Ana', help: 'texto largo (".hola ayuda")' },
//       en: { summary: 'says hi', example: '.hola Ana', help: 'long text (".hola help")' },
//     },
//     always: false,              // true = funciona aunque el bot esté apagado en el chat
//     async run(ctx) { ... },
//   };
const fs = require('fs');
const path = require('path');
const { makeT, lookup } = require('./i18n');

function loadCommands(dirs = [path.join(__dirname, '..', 'commands'), path.join(__dirname, '..', 'private', 'commands')]) {
  const map = new Map();
  const list = [];
  const files = [].concat(dirs).filter((d) => fs.existsSync(d))
    .flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort().map((f) => path.join(dir, f)));
  for (const file of files) {
    const f = path.relative(path.join(__dirname, '..'), file);
    // un archivo puede traer un comando o una lista de comandos
    const mods = (() => { try { const x = require(file); return Array.isArray(x) ? x : [x]; } catch (e) { console.error(`⚠️ No pude cargar ${f}: ${e.message}`); return []; } })();
    for (const c of mods) try {
      if (!c || typeof c.name !== 'string' || typeof c.run !== 'function') throw new Error('le falta "name" o "run"');
      const names = [c.name, ...(c.aliases || [])].map((n) => n.toLowerCase());
      for (const n of names) {
        if (map.has(n)) throw new Error(`el nombre ".${n}" ya lo usa otro comando`);
      }
      names.forEach((n) => map.set(n, c));
      list.push(c);
    } catch (e) {
      console.error(`⚠️ No pude cargar ${f}: ${e.message}`);
    }
  }
  return { map, list };
}

const CATEGORIES = ['sticker', 'download', 'audio', 'fun', 'other', 'bot'];

// Menú agrupado por categorías, en el idioma del chat
function buildHelp(list, lang, config) {
  const t = makeT(null, lang, { bot: config.BOT_NAME });
  const blocks = [];
  for (const cat of CATEGORIES) {
    const cmds = list.filter((c) => (c.category || 'other') === cat && lookup(c, lang, 'summary'));
    if (!cmds.length) continue;
    const lines = cmds.map((c) => `• *.${c.name}* — ${lookup(c, lang, 'summary')}`);
    blocks.push(`${t(`cat.${cat}`)}\n${lines.join('\n')}`);
  }
  return `${t('menu.title')}\n${t('menu.subtitle')}\n\n${t('menu.quick')}\n\n${blocks.join('\n\n')}\n\n${t('menu.footer')}`;
}

// Para sugerir "¿quisiste decir .yt?" cuando se equivocan de una letra
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function suggest(typed, map) {
  if (!/^[a-z0-9]{2,}$/i.test(typed)) return null;
  const limit = typed.length >= 5 ? 2 : 1;
  let best = null;
  for (const [name, cmd] of map) {
    const dist = editDistance(typed.toLowerCase(), name);
    if (dist <= limit && (!best || dist < best.dist)) best = { dist, name: cmd.name };
  }
  return best && best.name;
}

module.exports = { loadCommands, buildHelp, suggest };
