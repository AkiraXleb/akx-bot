// .yt <link> → descarga de YouTube (video, shorts o solo audio)
const { makeDownloadCommand } = require('../lib/download-command');
module.exports = makeDownloadCommand({
  name: 'yt', aliases: ['youtube'], label: 'YouTube', emoji: '▶️', quality: true,
  summary: { es: 'Descarga videos de YouTube (o solo el audio en MP3)', en: 'Download YouTube videos (or just the audio as MP3)' },
  notes: {
    es: 'Por defecto mando hasta 720p y, si pesa mucho, bajo la calidad sola.',
    en: 'By default I send up to 720p and lower the quality by myself if it\'s too big.',
  },
});
