// .x <link> → descarga de X (Twitter)
const { makeDownloadCommand } = require('../lib/download-command');
module.exports = makeDownloadCommand({
  name: 'x', aliases: ['tw', 'twitter'], label: 'X (Twitter)', emoji: '🐦', quality: false,
  summary: { es: 'Descarga videos de X (Twitter)', en: 'Download X (Twitter) videos' },
  notes: {
    es: 'Solo posts que tengan video o GIF.',
    en: 'Only posts that have a video or GIF.',
  },
});
