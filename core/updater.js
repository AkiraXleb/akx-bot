// Auto-actualización: yt-dlp y el código del bot (desde GitHub, solo con fast-forward)
// Se apaga con la variable de entorno AUTO_UPDATE=off
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { writeJson } = require('./json-store');

const ROOT = path.join(__dirname, '..');
const BRANCH = 'main';
const CHECK_EVERY_MS = 12 * 60 * 60 * 1000; // cada 12 horas

function enabled() {
  return String(process.env.AUTO_UPDATE || 'on').toLowerCase() !== 'off';
}

// Ejecuta un comando y devuelve { code, out } sin lanzar excepciones
function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    let out = '';
    let p;
    try {
      p = spawn(cmd, args, { cwd: opts.cwd || ROOT, stdio: ['ignore', 'pipe', 'pipe'], shell: !!opts.shell, windowsHide: true });
    } catch (e) {
      return resolve({ code: -1, out: String(e.message) });
    }
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => p.kill('SIGKILL'), opts.timeoutMs || 120000);
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out: String(e.message) }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
}

// El registro de transacción permite restaurar dependencias si se apaga el equipo a mitad del intercambio.
async function recoverUpdate(root = ROOT, execute = run) {
  const dataDir = path.join(root, 'data');
  const journal = path.join(dataDir, 'update-pending.json');
  if (!fs.existsSync(journal)) return;
  const { stage, remote, hadPrevious } = JSON.parse(fs.readFileSync(journal, 'utf8'));
  if (typeof stage !== 'string' || path.dirname(stage) !== dataDir || !path.basename(stage).startsWith('update-') ||
      typeof remote !== 'string' || typeof hadPrevious !== 'boolean') throw new Error('Registro de actualización inválido');
  const head = await execute('git', ['rev-parse', 'HEAD'], { cwd: root });
  if (head.code !== 0) throw new Error('No pude comprobar la versión durante la recuperación');
  const modules = path.join(root, 'node_modules');
  const backup = path.join(stage, 'previous-modules');
  const replacement = path.join(stage, 'node_modules');
  if (head.out.trim() !== remote) {
    if (fs.existsSync(backup)) {
      if (fs.existsSync(modules)) {
        fs.renameSync(modules, path.join(stage, 'failed-modules'));
      }
      fs.renameSync(backup, modules);
    } else if (!hadPrevious && !fs.existsSync(replacement) && fs.existsSync(modules)) {
      fs.renameSync(modules, replacement);
    } else if (hadPrevious && !fs.existsSync(modules)) {
      throw new Error('No encontré las dependencias anteriores');
    }
  } else if (!fs.existsSync(modules)) {
    throw new Error('No encontré las dependencias de la versión actualizada');
  }
  fs.unlinkSync(journal);
  try { fs.rmSync(stage, { recursive: true, force: true }); } catch {}
}

// Comprueba las dependencias en un directorio aislado antes de reemplazar nada.
async function installUpdate(root, git, remote, execute) {
  const dataDir = path.join(root, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const stage = fs.mkdtempSync(path.join(dataDir, 'update-'));
  const modules = path.join(root, 'node_modules');
  const backup = path.join(stage, 'previous-modules');
  const journal = path.join(dataDir, 'update-pending.json');
  try {
    for (const file of ['package.json', 'package-lock.json']) {
      const result = await git('show', `${remote}:${file}`);
      if (result.code !== 0) return false;
      fs.writeFileSync(path.join(stage, file), result.out);
    }
    const args = ['ci', '--no-audit', '--no-fund'];
    if ((process.env.PREFIX || '').includes('com.termux')) args.push('--omit=optional');
    const npm = await execute('npm', args, { cwd: stage, timeoutMs: 600000, shell: process.platform === 'win32' });
    if (npm.code !== 0) {
      console.log('⚠️ No pude preparar las dependencias de la actualización. Se conserva la versión actual.');
      return false;
    }
    if (!(await cleanCheckout(git))) return false;
    const hadPrevious = fs.existsSync(modules);
    writeJson(journal, { stage, remote, hadPrevious });
    if (hadPrevious) fs.renameSync(modules, backup);
    fs.renameSync(path.join(stage, 'node_modules'), modules);
    return (await git('merge', '--ff-only', '--quiet', remote)).code === 0;
  } finally {
    if (fs.existsSync(journal)) await recoverUpdate(root, execute);
    else try { fs.rmSync(stage, { recursive: true, force: true }); } catch {}
  }
}

async function cleanCheckout(git) {
  const dirty = await git('status', '--porcelain', '--untracked-files=no');
  return dirty.code === 0 && !dirty.out.trim();
}

/**
 * Actualiza el código si hay commits nuevos en origin/main.
 * Solo hace fast-forward y solo si no hay cambios locales en archivos del proyecto.
 * Devuelve { updated, reason }.
 */
async function updateBotCode({ defer = false, root = ROOT, execute = run } = {}) {
  if (!fs.existsSync(path.join(root, '.git'))) return { updated: false, reason: 'no es un repositorio git (¿bajaste el zip?)' };
  const git = (...args) => execute('git', args, { cwd: root });
  if (!(await cleanCheckout(git))) return { updated: false, reason: 'tienes cambios locales en el código o no pude leer su estado' };

  const fetch = await git('fetch', '--quiet', 'origin', BRANCH);
  if (fetch.code !== 0) return { updated: false, reason: 'sin conexión con GitHub' };

  const headResult = await git('rev-parse', 'HEAD');
  const remoteResult = await git('rev-parse', `origin/${BRANCH}`);
  if (headResult.code !== 0 || remoteResult.code !== 0) return { updated: false, reason: 'no pude leer las versiones de git' };
  const head = headResult.out.trim();
  const remote = remoteResult.out.trim();
  if (!head || !remote || head === remote) return { updated: false, reason: 'ya está al día' };

  // Solo avanzamos si HEAD es ancestro de origin/main (nada de reescribir historia ni mezclar)
  const anc = await git('merge-base', '--is-ancestor', head, remote);
  if (anc.code !== 0) return { updated: false, reason: 'tu copia se desvió de GitHub; no se toca nada' };

  if (defer) return { updated: false, pending: true, reason: 'hay una versión lista para instalar al reiniciar' };
  const diff = await git('diff', '--name-only', head, remote);
  if (diff.code !== 0) return { updated: false, reason: 'no pude leer los cambios' };
  const changed = diff.out.split('\n').map((s) => s.trim());
  let updated;
  if (changed.includes('package.json') || changed.includes('package-lock.json')) {
    updated = await installUpdate(root, git, remote, execute);
  } else {
    updated = (await cleanCheckout(git)) && (await git('merge', '--ff-only', '--quiet', remote)).code === 0;
  }
  if (!updated) return { updated: false, reason: 'no pude aplicar la actualización; se conserva la versión actual' };
  return { updated: true, reason: `${head.slice(0, 7)} → ${remote.slice(0, 7)}` };
}

/**
 * Averigua con qué Python se instaló el comando yt-dlp (para actualizar ESE y no otro,
 * útil cuando hay varios Pythons instalados).
 * - Windows: yt-dlp.exe vive en <Python>\\Scripts\\, el python.exe está un nivel arriba.
 * - Linux/Mac/Termux: el script de pip trae el intérprete en su primera línea (#!).
 */
function pythonOf(cmd) {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync('where', [cmd], { encoding: 'utf8', windowsHide: true });
      const first = (r.stdout || '').split(/\r?\n/).find(Boolean);
      if (!first) return null;
      const dir = path.dirname(first);
      if (path.basename(dir).toLowerCase() !== 'scripts') return null;
      const py = path.join(path.dirname(dir), 'python.exe');
      return fs.existsSync(py) ? py : null;
    }
    const r = spawnSync('which', [cmd], { encoding: 'utf8', windowsHide: true });
    const file = (r.stdout || '').trim().split('\n')[0];
    if (!file) return null;
    const head = fs.readFileSync(file, 'utf8').slice(0, 300).split('\n')[0];
    const m = head.match(/^#!\s*(\S+python[\d.]*)/);
    return m && fs.existsSync(m[1]) ? m[1] : null;
  } catch {
    return null;
  }
}

/**
 * Actualiza yt-dlp: primero con su propio "-U" (ejecutable oficial); si se instaló con pip, usa pip.
 */
async function updateYtDlp(findYtDlp) {
  let found;
  try { found = findYtDlp(); } catch { return { updated: false, reason: 'yt-dlp no está instalado' }; }
  const usesPython = found.cmd.startsWith('python');
  if (!usesPython) {
    const r = await run(found.cmd, ['-U'], { timeoutMs: 180000 });
    const out = r.out.toLowerCase();
    if (r.code === 0 && !/pip|package manager|installed (with|via|using)/.test(out)) {
      return { updated: /updated yt-dlp|updating to/.test(out), reason: r.out.trim().split('\n').pop() };
    }
  }
  const py = usesPython ? found.cmd : (pythonOf(found.cmd) || (process.platform === 'win32' ? 'python' : 'python3'));
  // Con curl-cffi (TikTok bloquea sin eso) y yt-dlp-ejs (YouTube lo necesita); si no se puede, solo yt-dlp
  let pip = await run(py, ['-m', 'pip', 'install', '-U', 'yt-dlp[default,curl-cffi]', 'yt-dlp-ejs'], { timeoutMs: 300000 });
  if (pip.code !== 0) pip = await run(py, ['-m', 'pip', 'install', '-U', 'yt-dlp'], { timeoutMs: 300000 });
  if (pip.code !== 0) return { updated: false, reason: 'no pude actualizar yt-dlp (actualízalo a mano)' };
  return { updated: /successfully installed/i.test(pip.out), reason: 'yt-dlp (pip)' };
}

/**
 * Revisa todo. Devuelve { restart } = true si el código del bot cambió.
 */
async function checkAll(findYtDlp, { defer = false, checkDownloads = true } = {}) {
  if (!enabled()) return { restart: false };
  const code = await updateBotCode({ defer });
  if (code.updated) console.log(`⬆️  Bot actualizado (${code.reason}).`);
  else if (!/al día/.test(code.reason)) console.log(`ℹ️  Actualización del bot omitida: ${code.reason}.`);

  if (checkDownloads && !code.updated && !code.pending) {
    const y = await updateYtDlp(findYtDlp);
    if (y.updated) console.log('⬆️  yt-dlp actualizado.');
  }
  return { restart: code.updated || Boolean(code.pending) };
}

module.exports = { pythonOf, checkAll, updateBotCode, updateYtDlp, recoverUpdate, enabled, CHECK_EVERY_MS };
