// Auto-actualización: yt-dlp y el código del bot (desde GitHub, solo con fast-forward)
// Se apaga con la variable de entorno AUTO_UPDATE=off
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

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

const git = (...args) => run('git', args);

/**
 * Actualiza el código si hay commits nuevos en origin/main.
 * Solo hace fast-forward y solo si no hay cambios locales en archivos del proyecto.
 * Devuelve { updated, reason }.
 */
async function updateBotCode() {
  if (!fs.existsSync(path.join(ROOT, '.git'))) return { updated: false, reason: 'no es un repositorio git (¿bajaste el zip?)' };
  if (spawnSync('git', ['--version'], { stdio: 'ignore', windowsHide: true }).status !== 0) return { updated: false, reason: 'git no está instalado' };

  const dirty = await git('status', '--porcelain', '--untracked-files=no');
  if (dirty.code !== 0) return { updated: false, reason: 'no pude leer el estado de git' };
  // package-lock.json lo reescribe npm solo: no cuenta como cambio tuyo
  const mine = dirty.out.split('\n').map((l) => l.trim()).filter((l) => l && !/\spackage-lock\.json$/.test(l));
  if (mine.length) return { updated: false, reason: 'tienes cambios locales en el código; no se toca nada' };

  const fetch = await git('fetch', '--quiet', 'origin', BRANCH);
  if (fetch.code !== 0) return { updated: false, reason: 'sin conexión con GitHub' };

  const head = (await git('rev-parse', 'HEAD')).out.trim();
  const remote = (await git('rev-parse', `origin/${BRANCH}`)).out.trim();
  if (!head || !remote || head === remote) return { updated: false, reason: 'ya está al día' };

  // Solo avanzamos si HEAD es ancestro de origin/main (nada de reescribir historia ni mezclar)
  const anc = await git('merge-base', '--is-ancestor', 'HEAD', `origin/${BRANCH}`);
  if (anc.code !== 0) return { updated: false, reason: 'tu copia se desvió de GitHub; no se toca nada' };

  const changed = (await git('diff', '--name-only', 'HEAD', `origin/${BRANCH}`)).out.split('\n').map((s) => s.trim());
  await git('checkout', '--', 'package-lock.json'); // descarta lo que npm le hubiera cambiado, para que el merge no choque
  const merge = await git('merge', '--ff-only', '--quiet', `origin/${BRANCH}`);
  if (merge.code !== 0) return { updated: false, reason: 'no pude aplicar la actualización' };

  if (changed.includes('package.json') || changed.includes('package-lock.json')) {
    const args = ['install', '--no-audit', '--no-fund'];
    if ((process.env.PREFIX || '').includes('com.termux')) args.push('--omit=optional');
    // En Windows, npm es un .cmd y Node moderno no lo deja ejecutar sin shell (los argumentos son fijos, no vienen de nadie)
    const npm = await run('npm', args, { timeoutMs: 600000, shell: process.platform === 'win32' });
    if (npm.code !== 0) console.log('⚠️ npm install falló tras actualizar:', npm.out.trim().split('\n').pop());
    await git('checkout', '--', 'package-lock.json'); // que npm no deje el repo "sucio" y bloquee la próxima actualización
  }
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
async function checkAll(findYtDlp) {
  if (!enabled()) return { restart: false };
  const code = await updateBotCode();
  if (code.updated) console.log(`⬆️  Bot actualizado (${code.reason}).`);
  else if (!/al día/.test(code.reason)) console.log(`ℹ️  Actualización del bot omitida: ${code.reason}.`);

  const y = await updateYtDlp(findYtDlp);
  if (y.updated) console.log('⬆️  yt-dlp actualizado.');
  return { restart: code.updated };
}

module.exports = { pythonOf, checkAll, updateBotCode, updateYtDlp, enabled, CHECK_EVERY_MS };
