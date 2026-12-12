// Idiomas: cada chat tiene el suyo (".lang en"). Si falta una traducción se usa español.
const locales = require('./locales');

const LANGS = ['es', 'en'];
const ALIASES = {
  es: ['es', 'esp', 'español', 'espanol', 'spanish', 'castellano'],
  en: ['en', 'eng', 'english', 'ingles', 'inglés'],
};

// "English" / "en" / "inglés" → 'en'   (null si no lo conoce)
function normalizeLang(s) {
  const x = (s || '').toLowerCase().trim();
  return LANGS.find((l) => ALIASES[l].includes(x)) || null;
}

// Busca un texto: primero en el comando (cmd.i18n), luego en los textos generales; idioma pedido y luego español
function lookup(cmd, lang, key) {
  return cmd?.i18n?.[lang]?.[key] ?? cmd?.i18n?.es?.[key] ?? locales[lang]?.[key] ?? locales.es[key];
}

function fill(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));
}

// t('clave', { variable: valor }) para un comando e idioma
function makeT(cmd, lang, base = {}) {
  return (key, vars) => {
    const v = lookup(cmd, lang, key);
    return v === undefined ? key : fill(v, { ...base, ...vars });
  };
}

module.exports = { LANGS, normalizeLang, lookup, fill, makeT };
