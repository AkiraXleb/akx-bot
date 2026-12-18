const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

function readJson(file, fallback, validate) {
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!validate(value)) throw new Error('formato inválido');
    return value;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`⚠️ No pude leer ${path.basename(file)}: ${e.code || 'JSON inválido'}`);
    return fallback;
  }
}

// Un cierre a mitad de escritura no deja truncado el archivo original.
function writeJson(file, value) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const temporary = path.join(dir, `.${path.basename(file)}.${randomUUID()}.tmp`);
  let fd;
  try {
    fd = fs.openSync(temporary, 'wx', 0o600);
    fs.writeFileSync(fd, JSON.stringify(value));
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(temporary, file);
    // Persiste también el cambio de nombre donde el sistema lo admite.
    if (process.platform !== 'win32') {
      try {
        const directory = fs.openSync(dir, 'r');
        try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
      } catch {}
    }
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temporary); } catch (e) { if (e.code !== 'ENOENT') console.error('⚠️ No pude limpiar un archivo temporal'); }
  }
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

module.exports = { readJson, writeJson, isRecord };
