// .ig <link> → descarga de Instagram (reels y videos)
const { makeDownloadCommand } = require('../lib/download-command');
module.exports = makeDownloadCommand({
  name: 'ig', aliases: ['insta', 'instagram'], label: 'Instagram', emoji: '📸', quality: false,
  summary: { es: 'Descarga reels y videos de Instagram', en: 'Download Instagram reels and videos' },
  notes: {
    es: 'Solo publicaciones con video de cuentas públicas (a veces Instagram pide cookies.txt, mira el README).',
    en: 'Only video posts from public accounts (sometimes Instagram needs a cookies.txt, see the README).',
  },
});
