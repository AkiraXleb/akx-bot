// AKX Bot — arranque: busca actualizaciones y conecta con WhatsApp
const updater = require('./core/updater');
const jobs = require('./core/jobs');
let bot;
let restarting = false;

async function shutdown(code) {
  jobs.pause();
  await jobs.waitIdle();
  if (bot) {
    try { require('./core/stats').flush(); } catch (e) { console.error('⚠️ No pude guardar estadísticas:', e.code || 'error'); }
    try { await bot.stopBot(); } catch (e) { console.error('⚠️ No pude cerrar la conexión:', e.message); }
  }
  process.exit(code);
}

// Si el bot se actualizó: reinicia (solo si lo lanzó launcher.js) cuando no haya trabajos en curso
async function applyRestart() {
  if (!process.env.AKX_LAUNCHER) {
    console.log('ℹ️  Hay una versión nueva del bot. Reinicia (Ctrl+C y volver a iniciar) para usarla.');
    return;
  }
  if (restarting) return;
  restarting = true;
  await shutdown(42);
}

async function main() {
  // La recuperación se ejecuta antes de importar Baileys y las demás dependencias.
  await updater.recoverUpdate();
  const { findYtDlp } = require('./lib/downloader');
  const launched = Boolean(process.env.AKX_LAUNCHER);
  if (updater.enabled()) {
    console.log('🔎 Buscando actualizaciones...');
    try {
      const r = await updater.checkAll(findYtDlp, { defer: !launched });
      if (r.restart && launched) return applyRestart();
      if (r.restart) await applyRestart();
    } catch (e) {
      await updater.recoverUpdate();
      console.log('ℹ️  No pude buscar actualizaciones:', e.message);
    }
    let checking = false;
    setInterval(async () => {
      if (checking || restarting) return;
      checking = true;
      try {
        const r = await updater.checkAll(findYtDlp, { defer: true, checkDownloads: false });
        if (r.restart) await applyRestart();
        else if (!jobs.count()) {
          jobs.pause();
          try { await updater.updateYtDlp(findYtDlp); } finally { jobs.resume(); }
        }
      } catch (e) {
        console.log('ℹ️  No pude buscar actualizaciones:', e.message);
      } finally { checking = false; }
    }, updater.CHECK_EVERY_MS).unref();
  }
  bot = require('./core/bot');
  await bot.startBot({ onTerminal: () => {
    if (restarting) return;
    restarting = true;
    shutdown(43).catch((e) => { console.error('⚠️ No pude cerrar el bot:', e.message); process.exit(43); });
  } });
}

main().catch((e) => {
  console.error('❌ No pude iniciar el bot:', e.message);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    if (restarting) return;
    restarting = true;
    shutdown(0).catch((e) => { console.error('⚠️ No pude cerrar el bot:', e.message); process.exit(1); });
  });
}
