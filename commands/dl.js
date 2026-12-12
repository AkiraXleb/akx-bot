// .dl <link> → descarga de cualquier plataforma compatible (detecta cuál es)
const { makeDownloadCommand } = require('../lib/download-command');
module.exports = makeDownloadCommand({
  name: 'dl', aliases: ['download', 'bajar'], label: 'TikTok · YouTube · Instagram · X', emoji: '📥', quality: true,
  summary: { es: 'Descarga de cualquier link compatible (detecta la red solo)', en: 'Download from any supported link (detects the site by itself)' },
});
