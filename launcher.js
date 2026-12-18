// Lanzador: corre el bot y lo reinicia solo cuando se actualiza (código de salida 42)
const { spawn } = require('child_process');
const path = require('path');

function launch() {
  const child = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
    windowsHide: true, // en segundo plano (pm2) Windows abriría una ventana nueva para el bot
    stdio: 'inherit',
    env: { ...process.env, AKX_LAUNCHER: '1' },
  });
  const forward = (sig) => () => child.kill(sig);
  process.once('SIGINT', forward('SIGINT'));
  process.once('SIGTERM', forward('SIGTERM'));
  child.once('error', (e) => {
    console.error('❌ No pude iniciar el proceso del bot:', e.message);
    process.exit(1);
  });
  child.on('exit', (code, signal) => {
    if (code === 42) {
      console.log('\n🔄 Reiniciando con la versión nueva...\n');
      process.removeAllListeners('SIGINT');
      process.removeAllListeners('SIGTERM');
      return setTimeout(launch, 1000);
    }
    process.exit(code ?? (signal ? 1 : 0));
  });
}

launch();
