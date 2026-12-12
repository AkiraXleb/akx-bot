// .tt <link> → descarga de TikTok
const { makeDownloadCommand } = require('../lib/download-command');
module.exports = makeDownloadCommand({
  name: 'tt', aliases: ['tiktok'], label: 'TikTok', emoji: '🎵', quality: false,
  summary: { es: 'Descarga videos de TikTok', en: 'Download TikTok videos' },
});
