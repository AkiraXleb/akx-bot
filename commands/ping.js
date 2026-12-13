// .ping → ¿el bot está vivo? versión, tiempo encendido y herramientas
const { spawnSync } = require('child_process');
const pkg = require('../package.json');

function uptime(sec, lang) {
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  const u = lang === 'en' ? ['d', 'h', 'min'] : ['d', 'h', 'min'];
  return [d && `${d}${u[0]}`, (d || h) && `${h}${u[1]}`, `${m}${u[2]}`].filter(Boolean).join(' ');
}

function version(cmd, pre, flag) {
  try {
    const r = spawnSync(cmd, [...pre, flag], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    return r.status === 0 ? (r.stdout || '').trim().split('\n')[0] : null;
  } catch {
    return null;
  }
}

module.exports = {
  name: 'ping',
  aliases: ['estado', 'status'],
  category: 'bot',
  i18n: {
    es: {
      summary: 'Comprueba que el bot está vivo y muestra su estado',
      example: '.ping',
      title: '🏓 *Pong!*',
      lines: 'Versión: {version}\nEncendido hace: {up}\nChats activos: {chats}\nyt-dlp: {ytdlp}\nffmpeg: {ffmpeg}',
      missing: 'no encontrado ⚠️',
    },
    en: {
      summary: 'Check the bot is alive and show its status',
      example: '.ping',
      title: '🏓 *Pong!*',
      lines: 'Version: {version}\nUptime: {up}\nActive chats: {chats}\nyt-dlp: {ytdlp}\nffmpeg: {ffmpeg}',
      missing: 'not found ⚠️',
    },
  },
  async run(ctx) {
    const { findYtDlp } = require('../lib/downloader');
    let yt = null;
    try { const y = findYtDlp(); yt = version(y.cmd, y.pre, '--version'); } catch {}
    let ff = null;
    try { ff = (version(require('../lib/converter').ffmpegPath, [], '-version') || '').replace(/^ffmpeg version\s+/, '').split(' ')[0] || null; } catch {}
    const count = ctx.chats.count ? ctx.chats.count() : '?';
    await ctx.reply(`${ctx.t('title')}\n${ctx.t('lines', {
      version: pkg.version, up: uptime(process.uptime(), ctx.lang), chats: count,
      ytdlp: yt || ctx.t('missing'), ffmpeg: ff || ctx.t('missing'),
    })}`);
  },
};
