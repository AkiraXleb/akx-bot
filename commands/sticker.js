// .s → convierte un video (con sonido) o una foto en sticker
const { findMedia } = require('../core/messages');
const { parseArgs, makeSticker, makeImageSticker } = require('../lib/stickers');

module.exports = {
  name: 's',
  category: 'sticker',
  i18n: {
    es: {
      summary: 'Convierte un video (con sonido 🔊) o una foto en sticker',
      example: 'manda un video con el texto  .s',
      help: `*.s* — Hacer un sticker 🎬

*¿Cómo se usa?*
1️⃣ Manda un *video* o una *foto*.
2️⃣ En el cuadro que dice _"Añade un comentario"_ (antes de enviar), escribe *.s*
   _(o responde a un video/foto que ya mandaste, escribiendo *.s*)_
3️⃣ Espera unos segundos: te llega el sticker. Si el video tenía sonido, ¡el sticker suena! 🔊 (tócalo)

*Ejemplos:* (se escriben en lugar de solo .s)
• *.s* → sticker normal
• *.s Gato bailando* → le pone nombre
• *.s 3-8* → usa solo del segundo 3 al 8 _(máx 10 s)_

*¿Se ve cortado? Elige qué parte se queda* ✂️
El sticker es cuadrado, así que si el video es ancho o alto se recorta. Dile cuál parte quieres:
• *.s izq* → se queda el lado izquierdo
• *.s der* → se queda el lado derecho
• *.s arriba* / *.s abajo*
• *.s x30* → punto exacto: 30% desde la izquierda _(0 a 100)_
• *.s fit* → sin recortar nada (se ve el video entero con bordes)

*Efectos* ✨
• *.s rapido* / *.s lento* → cambia la velocidad
• *.s reversa* → al revés ⏪
• *.s boomerang* → ida y vuelta 🔁
• *.s byn* → blanco y negro
• *.s circulo* → sticker redondo ⭕
• ¿Con texto? usa *.meme* 😂

*Más opciones*
• *.s hd* → más fluido _(pesa más; puede no verse en algunos celulares)_
• *.s mudo* → sin sonido
• *.s mp4* → además te mando el video cuadrado

Se pueden juntar, el nombre va siempre al final:
• *.s izq 2-6 rapido circulo Mi gato*

💡 También con links: *.tt <link> s*, *.yt <link> s*`,
    },
    en: {
      summary: 'Turn a video (with sound 🔊) or a photo into a sticker',
      example: 'send a video with the text  .s',
      help: `*.s* — Make a sticker 🎬

*How do I use it?*
1️⃣ Send a *video* or a *photo*.
2️⃣ In the box that says _"Add a caption"_ (before sending), type *.s*
   _(or reply to a video/photo you already sent, typing *.s*)_
3️⃣ Wait a few seconds: the sticker arrives. If the video had sound, the sticker plays it! 🔊 (tap it)

*Examples:* (type these instead of just .s)
• *.s* → normal sticker
• *.s Dancing cat* → gives it a name
• *.s 3-8* → uses only second 3 to 8 _(max 10 s)_

*Looks cut off? Choose which part stays* ✂️
Stickers are square, so wide or tall videos get cropped. Tell me which part you want:
• *.s left* → keeps the left side
• *.s right* → keeps the right side
• *.s top* / *.s bottom*
• *.s x30* → exact point: 30% from the left _(0 to 100)_
• *.s fit* → no cropping (whole video with borders)

*Effects* ✨
• *.s fast* / *.s slow* → changes the speed
• *.s reverse* → backwards ⏪
• *.s boomerang* → back and forth 🔁
• *.s bw* → black and white
• *.s circle* → round sticker ⭕
• With text? use *.meme* 😂

*More options*
• *.s hd* → smoother _(heavier; may not play on some phones)_
• *.s mute* → no sound
• *.s mp4* → also sends you the square video

You can combine them, the name always goes last:
• *.s left 2-6 fast circle My cat*

💡 Works with links too: *.tt <link> s*, *.yt <link> s*`,
    },
  },

  heavy: true,

  async run(ctx) {
    const { m, jid, msg, config } = ctx;

    // ¿Viene un video o una imagen, en este mensaje o en el que respondes?
    const found = findMedia(msg, m, jid, ['videoMessage', 'imageMessage']);
    if (!found) return ctx.reply(ctx.t('help'));

    if (Number(found.node.fileLength || 0) > config.MAX_VIDEO_BYTES) return ctx.reply(ctx.t('sticker.big'));

    await ctx.react('⏳');
    const buffer = await ctx.download(found.target);
    if (found.type === 'imageMessage') {
      await makeImageSticker(ctx, buffer, parseArgs(ctx.args));
    } else {
      await makeSticker(ctx, buffer, parseArgs(ctx.args));
    }
    await ctx.react('✅');
  },
};
