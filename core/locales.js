// Textos del bot en cada idioma (los de cada comando están en su propio archivo, en "i18n").
// Para agregar un idioma: copia el bloque "es", tradúcelo y añádelo también en LANGS de core/i18n.js.
module.exports = {
  es: {
    'menu.title': '*{bot}* 🤖',
    'menu.subtitle': '_Hago stickers, descargo videos y mucho más. Funciono donde me activaron con *.akx on*._',
    'menu.quick': '👉 *EMPIEZA AQUÍ*\n1️⃣ *Sticker:* manda un video o foto y, en el mismo mensaje (donde dice _"Añade un comentario"_), escribe *.s*\n2️⃣ *Descargar un video:* escribe *.dl* y pega el link (TikTok, YouTube, Instagram o X)\n3️⃣ *Solo el audio:* escribe *.yt mp3* y pega el link\n4️⃣ *Efectos:* agrega palabras a *.s*, como *.s rapido*, *.s reversa*, *.s circulo* o *.s byn*\n\n📖 *Lista completa de comandos:*',
    'menu.example': 'Ej:',
    'menu.footer': '❓ ¿No entiendes un comando? Escribe su nombre y *ayuda*, y te explico paso a paso. Ej: *.s ayuda*\n🌐 Idioma: *.lang en* → English',
    'cat.bot': '🤖 *BOT*',
    'cat.sticker': '🎬 *STICKERS*',
    'cat.download': '📥 *DESCARGAS*',
    'cat.audio': '🎧 *AUDIO*',
    'cat.fun': '🎮 *DIVERSIÓN*',
    'cat.other': '🧰 *HERRAMIENTAS*',

    'didyoumean': '🤔 No conozco *.{typed}*. ¿Quisiste decir *.{suggest}*?\nEscribe *.menu* para ver todo lo que puedo hacer.',
    'oops': '⚠️ Algo salió mal con *.{cmd}*. Intenta de nuevo o con otro archivo.',

    'akx.on': '✅ *{bot} activado* en este chat.\nEscribe *.menu* para ver qué puedo hacer.\n\n🌐 Idioma: *.lang en* → English',
    'akx.off': '💤 {bot} desactivado en este chat. Para volver: *.akx on*',
    'akx.isoff': 'El bot está apagado en este chat. Escribe *.akx on* para activarlo.',

    'lang.current': '🌐 Idioma de este chat: *Español*\nPara cambiarlo: *.lang en* (English) o *.lang es* (Español)',
    'lang.set': '✅ Listo, ahora te hablo en *español*.',

    'err.BAD_LINK': '⚠️ Ese link no es compatible. Acepto links de *TikTok, YouTube, Instagram y X (Twitter)*.',
    'err.NO_YTDLP': '⚠️ Falta yt-dlp en el equipo donde corre el bot. En Termux: *pip install -U yt-dlp*',
    'err.TIMEOUT': '⚠️ {platform} tardó demasiado en responder. Intenta de nuevo.',
    'err.PRIVATE': '⚠️ Ese contenido es privado o no está disponible.',
    'err.LOGIN': '⚠️ {platform} pide iniciar sesión para ver eso. Se puede resolver con un archivo *cookies.txt* (mira el README).',
    'err.BOTCHECK': '⚠️ YouTube me pidió verificar que no soy un robot. Se puede resolver con un archivo *cookies.txt* (mira el README) o actualizando yt-dlp.',
    'err.TOO_BIG': '⚠️ Es muy pesado (máx {mb} MB). Prueba con menos calidad (*.yt 360 <link>*) o solo el audio (*.yt mp3 <link>*).',
    'err.TOO_LONG': '⚠️ Es muy largo (máx {min} minutos).',
    'err.NO_VIDEO': '⚠️ No encontré un video en ese link (¿es una publicación de solo fotos?).',
    'err.UNAVAILABLE': '⚠️ Ese video ya no está disponible o fue eliminado.',
    'err.NO_FFMPEG': '⚠️ Falta ffmpeg en el equipo donde corre el bot. En Termux: *pkg install ffmpeg*',
    'err.BLOCKED': '⚠️ {platform} bloqueó la descarga. Actualiza yt-dlp (*pip install -U yt-dlp*) y reinicia el bot. Si sigue, mira la sección de solución de problemas del README.',
    'err.GENERIC': '⚠️ No pude descargar eso. Intenta de nuevo en un momento.',
    'err.NO_DRAWTEXT': '⚠️ El ffmpeg del equipo donde corre el bot no sabe escribir texto. Instala ffmpeg completo (Linux: *sudo apt install ffmpeg* · Termux: *pkg install ffmpeg*) y reinicia el bot.',
    'err.MEDIA_BIG': '⚠️ El archivo es muy pesado (máx {mb} MB). Prueba con uno más pequeño.',
    'err.MEDIA_TIMEOUT': '⚠️ La descarga del archivo tardó demasiado. Intenta de nuevo.',
    'err.FFMPEG_TIMEOUT': '⚠️ La conversión tardó demasiado. Prueba con un archivo más corto o pequeño.',

    'dl.caption': '📥 {title}\n_{bot}_',
    'dl.caption.plain': '📥 Descargado con {bot}',
    'dl.noaudio': '⚠️ Ese video no tiene audio que extraer.',

    'ratelimit': '⏳ Vas muy rápido. Espera un momento antes de pedir otra cosa (límite por minuto).',
    'akx.denied': '🚫 Este bot es privado: tu número no está en la lista de permitidos.',

    'sticker.noaudio': '🔇 Ese video no tiene audio, te lo mandé sin sonido.',
    'sticker.big': '⚠️ El video es muy pesado (máx 50 MB).',

    // Menú según el archivo que mandas sin comando
    'fm.title': '🤔 *¿Qué quieres hacer con esto?*',
    'fm.reply': '👉 Responde solo con el *número* (por ejemplo *1*).',
    'fm.hint.meme': '💡 ¿Con texto? Responde al archivo con *.meme tu texto*',
    'fm.sticker.video': 'Sticker con sonido 🔊',
    'fm.sticker.photo': 'Sticker',
    'fm.circle': 'Sticker redondo ⭕',
    'fm.boomerang': 'Sticker ida y vuelta 🔁',
    'fm.bw': 'Sticker en blanco y negro',
    'fm.mp3': 'Solo el audio (MP3) 🎧',
    'fm.mp3.audio': 'Pasarlo a MP3 🎧',
    'fm.mp3.sticker': 'Sacar su sonido (MP3) 🎧',
    'fm.img': 'Pasarlo a foto 🖼️',
    'fm.chipmunk': 'Voz de ardilla 🐿️',
    'fm.robot': 'Voz de robot 🤖',
    'fm.deep': 'Voz grave 👹',
    'fm.echo': 'Con eco 🗣️',

    // Fila de trabajos
    'queue.wait': '⏳ Estoy ocupado con otros pedidos. El tuyo está en la fila: puesto *{pos}*. Empiezo apenas se libere un lugar.',
    'queue.start': '▶️ ¡Tu turno! Ya estoy trabajando en tu pedido…',
    'queue.full': '⏳ Ahora mismo no puedo aceptar más trabajos. Intenta de nuevo en unos minutos.',

    // Pedidos con palabras e IA local
    'ai.understood': '🤖 Entendí: *{cmd}*',
    'ai.unknown': '🤖 Eso no lo sé hacer todavía. Escribe *.menu* para ver lo que puedo hacer.',
    'ai.down': '🤖 La IA está apagada; los demás comandos siguen funcionando.',
  },

  en: {
    'menu.title': '*{bot}* 🤖',
    'menu.subtitle': '_I make stickers, download videos and much more. I work wherever I was turned on with *.akx on*._',
    'menu.quick': '👉 *START HERE*\n1️⃣ *Sticker:* send a video or photo and, in the same message (where it says _"Add a caption"_), type *.s*\n2️⃣ *Download a video:* type *.dl* and paste the link (TikTok, YouTube, Instagram or X)\n3️⃣ *Audio only:* type *.yt mp3* and paste the link\n4️⃣ *Effects:* add words to *.s*, like *.s fast*, *.s reverse*, *.s circle* or *.s bw*\n\n📖 *Full list of commands:*',
    'menu.example': 'e.g.',
    'menu.footer': '❓ Don\'t get a command? Type its name and *help*, and I\'ll explain step by step. e.g. *.s help*\n🌐 Language: *.lang es* → Español',
    'cat.bot': '🤖 *BOT*',
    'cat.sticker': '🎬 *STICKERS*',
    'cat.download': '📥 *DOWNLOADS*',
    'cat.audio': '🎧 *AUDIO*',
    'cat.fun': '🎮 *FUN*',
    'cat.other': '🧰 *TOOLS*',

    'didyoumean': '🤔 I don\'t know *.{typed}*. Did you mean *.{suggest}*?\nType *.menu* to see everything I can do.',
    'oops': '⚠️ Something went wrong with *.{cmd}*. Try again or with another file.',

    'akx.on': '✅ *{bot} is on* in this chat.\nType *.menu* to see what I can do.\n\n🌐 Idioma: *.lang es* → Español',
    'akx.off': '💤 {bot} is off in this chat. To turn it back on: *.akx on*',
    'akx.isoff': 'The bot is off in this chat. Type *.akx on* to turn it on.',

    'lang.current': '🌐 Language of this chat: *English*\nTo change it: *.lang es* (Español) or *.lang en* (English)',
    'lang.set': '✅ Done, I\'ll talk to you in *English* now.',

    'err.BAD_LINK': '⚠️ That link isn\'t supported. I accept links from *TikTok, YouTube, Instagram and X (Twitter)*.',
    'err.NO_YTDLP': '⚠️ yt-dlp is missing on the machine running the bot. On Termux: *pip install -U yt-dlp*',
    'err.TIMEOUT': '⚠️ {platform} took too long to respond. Try again.',
    'err.PRIVATE': '⚠️ That content is private or unavailable.',
    'err.LOGIN': '⚠️ {platform} asks for a login to see that. A *cookies.txt* file can fix it (see the README).',
    'err.BOTCHECK': '⚠️ YouTube asked me to prove I\'m not a robot. A *cookies.txt* file (see the README) or updating yt-dlp can fix it.',
    'err.TOO_BIG': '⚠️ It\'s too big (max {mb} MB). Try a lower quality (*.yt 360 <link>*) or audio only (*.yt mp3 <link>*).',
    'err.TOO_LONG': '⚠️ It\'s too long (max {min} minutes).',
    'err.NO_VIDEO': '⚠️ I couldn\'t find a video in that link (is it a photo-only post?).',
    'err.UNAVAILABLE': '⚠️ That video is no longer available or was deleted.',
    'err.NO_FFMPEG': '⚠️ ffmpeg is missing on the machine running the bot. On Termux: *pkg install ffmpeg*',
    'err.BLOCKED': '⚠️ {platform} blocked the download. Update yt-dlp (*pip install -U yt-dlp*) and restart the bot. If it keeps failing, see the troubleshooting section of the README.',
    'err.GENERIC': '⚠️ I couldn\'t download that. Try again in a moment.',
    'err.NO_DRAWTEXT': '⚠️ The ffmpeg on the machine running the bot can\'t draw text. Install full ffmpeg (Linux: *sudo apt install ffmpeg* · Termux: *pkg install ffmpeg*) and restart the bot.',
    'err.MEDIA_BIG': '⚠️ The file is too big (max {mb} MB). Try a smaller file.',
    'err.MEDIA_TIMEOUT': '⚠️ Downloading the file took too long. Try again.',
    'err.FFMPEG_TIMEOUT': '⚠️ Conversion took too long. Try a shorter or smaller file.',

    'dl.caption': '📥 {title}\n_{bot}_',
    'dl.caption.plain': '📥 Downloaded with {bot}',
    'dl.noaudio': '⚠️ That video has no audio to extract.',

    'ratelimit': '⏳ You\'re going too fast. Wait a moment before asking for something else (per-minute limit).',
    'akx.denied': '🚫 This bot is private: your number is not on the allowed list.',

    'sticker.noaudio': '🔇 That video has no audio, so I sent it without sound.',
    'sticker.big': '⚠️ The video is too big (max 50 MB).',

    // Menu based on the file you send without a command
    'fm.title': '🤔 *What do you want to do with this?*',
    'fm.reply': '👉 Reply with just the *number* (for example *1*).',
    'fm.hint.meme': '💡 With text? Reply to the file with *.meme your text*',
    'fm.sticker.video': 'Sticker with sound 🔊',
    'fm.sticker.photo': 'Sticker',
    'fm.circle': 'Round sticker ⭕',
    'fm.boomerang': 'Back-and-forth sticker 🔁',
    'fm.bw': 'Black and white sticker',
    'fm.mp3': 'Audio only (MP3) 🎧',
    'fm.mp3.audio': 'Convert to MP3 🎧',
    'fm.mp3.sticker': 'Get its sound (MP3) 🎧',
    'fm.img': 'Turn into a photo 🖼️',
    'fm.chipmunk': 'Chipmunk voice 🐿️',
    'fm.robot': 'Robot voice 🤖',
    'fm.deep': 'Deep voice 👹',
    'fm.echo': 'With echo 🗣️',

    // Job queue
    'queue.wait': '⏳ I\'m busy with other requests. Yours is in line: position *{pos}*. I\'ll start as soon as a spot frees up.',
    'queue.start': '▶️ Your turn! I\'m working on your request now…',
    'queue.full': '⏳ I cannot accept more jobs right now. Try again in a few minutes.',

    // Requests in words and local AI
    'ai.understood': '🤖 Got it: *{cmd}*',
    'ai.unknown': '🤖 I can\'t do that yet. Type *.menu* to see what I can do.',
    'ai.down': '🤖 The AI is off; all the other commands still work.',
  },
};
