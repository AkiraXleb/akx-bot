// AKX Bot — arranque: busca actualizaciones y conecta con WhatsApp
const updater = require('./core/updater');
const jobs = require('./core/jobs');
const { startBot } = require('./core/bot');
const { findYtDlp } = require('./lib/downloader');

// Si el bot se actualizó: reinicia (solo si lo lanzó launcher.js) cuando no haya trabajos en curso
async function applyRestart() {
  if (!process.env.AKX_LAUNCHER) {
    console.log('ℹ️  Hay una versión nueva del bot. Reinicia (Ctrl+C y volver a iniciar) para usarla.');
    return;
  }
  await jobs.waitIdle();
  process.exit(42);
}

async function main() {
  if (updater.enabled()) {
    console.log('🔎 Buscando actualizaciones...');
    try {
      const r = await updater.checkAll(findYtDlp);
      if (r.restart) return applyRestart();
    } catch (e) {
      console.log('ℹ️  No pude buscar actualizaciones:', e.message);
    }
    setInterval(async () => {
      try {
        const r = await updater.checkAll(findYtDlp);
        if (r.restart) applyRestart();
      } catch {}
    }, updater.CHECK_EVERY_MS).unref();
  }
  startBot();
}

main();
