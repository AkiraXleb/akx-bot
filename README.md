<p align="center">
  <img src="assets/banner.png" alt="AKX Bot — stickers con sonido, descargas y más" width="100%">
</p>

<p align="center">
  <a href="https://github.com/AkiraXleb/akx-bot/actions/workflows/test.yml"><img src="https://github.com/AkiraXleb/akx-bot/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A520-3c873a" alt="Node 20+">
  <img src="https://img.shields.io/badge/idiomas-ES%20%7C%20EN-7c5cff" alt="ES | EN">
  <img src="https://img.shields.io/badge/Android-Termux-3ddc84" alt="Termux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-blue" alt="MIT"></a>
</p>

<p align="center"><b>🇪🇸 Español</b> · <a href="#english">🇬🇧 English</a></p>

Bot de WhatsApp **modular y bilingüe (español / English)**: stickers con sonido, descargas de TikTok, YouTube, Instagram y X, y lo que tú le agregues. Lo montas en tu casa, en tu propio celular Android (con Termux) o en un PC.

Hecho por **AkiraXleb** con **Claude**.

- 🧩 **Modular:** cada función es un archivo en `commands/`; agregar una nueva es crear un archivo
- 🔊 Stickers animados con el audio del video incluido (los nuevos *sound stickers* de WhatsApp)
- 🏷️ Nombre personalizado para cada sticker
- 📥 Descarga de **TikTok, YouTube, Instagram y X** (video o solo audio MP3), o lo convierte directo en sticker
- 🌐 **Español e inglés**: cada chat elige su idioma con `.lang`
- 🧭 Menú por categorías con ejemplos, y sugerencias si te equivocas al escribir un comando
- ✨ Efectos de sticker: velocidad, reversa, boomerang, blanco y negro, redondo; memes con texto (`.meme`) y stickers de texto (`.ttp`, y animados con `.attp` en 10 estilos: neón 💡, fuego 🔥, glitch 📺, rebote 🏀… mira `.estilos`)
- 🎙️ Efectos de voz (`.efecto ardilla`, `robot`, `eco`...), juegos (`.dado`, `.ppt`, `.bola`), encuestas, recordatorios, calculadora, clima y cambio de moneda
- 🖼️ Fotos a sticker, sticker a foto (`.img`), audio de videos y stickers (`.mp3`), códigos QR (`.qr`) y `.ping`
- 🤔 **Manda un archivo sin comando** y el bot pregunta qué hacer (*1. Sticker 2. Audio…*): respondes con el número
- ⏳ Fila de trabajos: si el bot está ocupado te dice tu puesto y te avisa cuando empieza
- 🩺 `.doctor` revisa ffmpeg, yt-dlp, Node, espacio y memoria, y dice cómo arreglar lo que falle
- 📄 Agrega `doc` a una descarga, `.mp3`, `.img` o `.efecto` para recibir el resultado como documento (sin compresión)
- 🗣️ **Pide cosas con palabras**, sin comandos: manda un video con _"pásalo a sticker redondo"_ o escribe _"descarga https://…"_
- 🤖 **IA local opcional** (`.ia`, con [Ollama](https://ollama.com)): conversa y, si le pides algo que el bot sabe hacer, lo hace
- 📱 Corre en Android sin PC (Termux)
- 🔒 Solo funciona en chats privados y solo donde lo actives con `.akx on`
- 🚫 **Nunca** responde en grupos, comunidades, canales, estados ni listas de difusión

> ⚠️ **Aviso:** usa [Baileys](https://github.com/WhiskeySockets/Baileys), una librería **no oficial** de WhatsApp. WhatsApp podría suspender el número que la usa. Lo más seguro es usar un **número secundario** para el bot. Úsalo bajo tu propia responsabilidad.

## ✨ Así se usa

```text
tú:   .akx on
bot:  ✅ AKX Bot activado en este chat. Escribe .menu para ver qué puedo hacer.

tú:   [video] .s 0-5 Gato bailando      → sticker con sonido 🔊
tú:   .yt https://youtu.be/...          → el video (hasta 720p)
tú:   .yt mp3 https://youtu.be/...      → solo el audio 🎧
tú:   .tt <link> s hd                   → TikTok directo a sticker
tú:   .lang en                          → now in English
```

| 🎬 Stickers | 📥 Descargas | 🎧 Audio | 🎮 Diversión | 🧰 Herramientas |
|---|---|---|---|---|
| `.s` video o foto | `.yt` YouTube | `.mp3` | `.dado` `.moneda` | `.recuerda 30m ...` |
| `.s rapido` `reversa` `boomerang` | `.tt` TikTok | `.efecto robot` | `.elige a \| b` | `.clima Santiago` |
| `.s byn` `circulo` `izq` | `.ig` Instagram | `.ardilla` `.eco` | `.bola` `.ppt` | `.cambio 100 usd clp` |
| `.meme arriba \| abajo` | `.x` X | | `.encuesta` | `.calc` `.qr` |
| `.ttp` `.attp` `.estilos` `.img` | `.dl` cualquiera | | `.stats` 🏆 | `.lang` `.ping` |

---

## 📱 Instalación en Android (Termux)

1. Instala **Termux** desde **[F-Droid](https://f-droid.org/packages/com.termux/)** (la versión de Play Store está desactualizada y falla).
2. Abre Termux y ejecuta:

```bash
pkg update -y && pkg install -y git
git clone https://github.com/AkiraXleb/akx-bot.git
cd akx-bot
bash termux-setup.sh
```

3. Inicia el bot:

```bash
bash iniciar.sh
```

**Para que Android no lo cierre:** en Ajustes, quita la optimización de batería para Termux y deja su notificación activa.

## 💻 Instalación en PC (Windows / Linux / Mac)

Necesitas [Node.js](https://nodejs.org) 20 o superior y [Git](https://git-scm.com). Para las descargas (TikTok, YouTube, Instagram, X), además [yt-dlp](https://github.com/yt-dlp/yt-dlp) (`pip install -U yt-dlp`); sin él, todo lo demás funciona igual.

```bash
git clone https://github.com/AkiraXleb/akx-bot.git
cd akx-bot
npm install
npm start
```

En PC, ffmpeg viene incluido automáticamente.

### 🪟 Dejarlo en segundo plano en Windows (sin ventana abierta)

En la carpeta `windows/` hay archivos de doble clic:

| Archivo | Qué hace |
|---|---|
| `vincular.bat` | Solo la primera vez: pide el número y muestra el código para vincular |
| `iniciar-oculto.bat` | Deja el bot corriendo **en segundo plano** (instala [pm2](https://pm2.keymetrics.io) si falta). Ya puedes cerrar todo |
| `ver-logs.bat` | Muestra lo que dice el bot (cerrar la ventana no lo apaga) |
| `detener.bat` | Apaga el bot |
| `inicio-con-windows.bat` | Hace que el bot arranque solo y oculto al prender el PC |

El bot funciona mientras el PC esté encendido. Las actualizaciones automáticas siguen funcionando.

---

## 🔗 Vincular WhatsApp

Al iniciar por primera vez, el bot pregunta el número de WhatsApp que va a usar:

```
📱 Número del WhatsApp del bot con código de país (ej: 56912345678)
```

- **Con número** → te da un código de 8 caracteres. En WhatsApp: **Dispositivos vinculados → Vincular dispositivo → "Vincular con número de teléfono"** y escribe el código. Funciona desde el mismo celular.
- **Vacío** → muestra un QR para escanear.

La sesión queda guardada en la carpeta `auth/`. **No la compartas ni la subas a ningún lado**: da acceso a tu WhatsApp.

## ▶️ Activar el bot en un chat

El bot está **apagado en todos los chats** hasta que lo actives. En un chat privado escribe:

| Comando | Qué hace |
|---|---|
| `.akx on` | Activa el bot en este chat |
| `.akx off` | Lo desactiva |

Los chats activados se recuerdan aunque reinicies el bot.

**Bot privado (opcional):** si defines la variable `AKX_ALLOWED` con tus números (`AKX_ALLOWED=56912345678,5491122334455`), solo esos números pueden hacer `.akx on`. Va en el entorno y no en el código, para no publicar números en el repo.
**Límite por minuto:** los comandos pesados (stickers, descargas, `.mp3`...) tienen un tope por chat (`RATE_LIMIT_PER_MIN` en `config.js`) para que nadie sature el bot.
**Fila de trabajos:** como máximo `MAX_PARALLEL_JOBS` trabajos a la vez (2 por defecto, o la variable `AKX_JOBS`); los demás esperan en fila y el bot avisa el puesto. La cola admite hasta 24 pedidos (variable `AKX_QUEUE`).
**Límites multimedia:** 50 MB por archivo recibido o descargado. Por defecto, la recepción tiene un máximo de 2 minutos y cada ejecución de FFmpeg, 3 minutos (variables `AKX_MEDIA_TIMEOUT_MS` y `AKX_FFMPEG_TIMEOUT_MS`).
**IA local:** admite una consulta simultánea por defecto (variable `AKX_AI_JOBS`) para no saturar Ollama.
**Menú por archivo:** si te mandan un video, foto, audio o sticker sin comando, el bot pregunta qué hacer. Lo que **tú** mandas a tus contactos nunca abre el menú; en tu chat contigo mismo (si el bot usa tu propio número) sí. Un comentario "." también cuenta como sin comando. Para apagarlo: variable `AKX_FILE_MENU=0`.

## 🧰 Comandos

Escribe **`.menu`** en el chat para ver todo agrupado por categorías, y **`.<comando> ayuda`** (por ejemplo `.yt ayuda`) para los detalles de cada uno. Si te equivocas de una letra, el bot te sugiere el comando correcto.

### 🎬 Stickers (`.s`)

Manda un video o una foto y en el comentario escribe `.s` (o responde a uno con `.s`):

| Comando | Qué hace |
|---|---|
| `.s` | Sticker con sonido (5 s, recortado al centro) |
| `.s izq` · `.s der` · `.s arriba` · `.s abajo` | **Qué parte del video se queda** al recortarlo a cuadrado (por defecto, el centro) |
| `.s x30` · `.s y70` | Punto exacto: 30% desde la izquierda / 70% desde arriba (0 a 100) |
| `.s fit` | Video entero, sin recortar, con bordes |
| `.s 3-8` | Del segundo 3 al 8 (máx 10 s) |
| `.s hd` | Más fluido (hasta 1 MB; puede no verse en algunos celulares) |
| `.s mudo` | Sin sonido |
| `.s mp4` | Además manda el MP4 512×512 |
| `.s Gato bailando` | Le pone nombre al sticker |
| `.s izq 2-6 hd Mi gato` | Todo combinado (**el nombre va al final**) |
| `.s ayuda` | Muestra la ayuda |

Quien recibe el sticker lo toca para escuchar el sonido. Necesita una versión de WhatsApp que ya tenga los stickers con sonido; si no, le llega como sticker normal.

**Tip:** mientras más corto el clip, más FPS. WhatsApp limita el peso de los stickers animados a ~500 KB.

### ✨ Efectos, memes y texto

| Comando | Qué hace |
|---|---|
| `.s rapido` · `.s lento` | Cambia la velocidad (también `2x`, `1.5x`, `0.5x`) |
| `.s reversa` · `.s boomerang` | Al revés · ida y vuelta (el sonido también) |
| `.s byn` · `.s circulo` | Blanco y negro · sticker redondo |
| `.meme Cuando el profe \| dice que no hay prueba` | Texto arriba y abajo sobre una foto o video |
| `.ttp Hola` · `.attp Hola` | Sticker de texto · con colores que cambian 🌈 |
| `.attp neon Hola` · `.attp fuego Hola` | Texto animado con un estilo: `escribir` ⌨️ `tambalear` 〰️ `neon` 💡 `arcoiris` 🌈 `latido` 💓 `rebote` 🏀 `temblor` 📳 `glitch` 📺 `fuego` 🔥 `aparecer` 🌫️ (en inglés: `type` `wobble` `neon` `rainbow` `pulse` `bounce` `shake` `glitch` `fire` `fade`) |
| `.estilos` | Te manda una muestra de cada estilo para que elijas |

### 🎙️ Audio, juegos y herramientas

| Comando | Qué hace |
|---|---|
| `.efecto ardilla` (respondiendo a un audio o video) | Nota de voz con efecto: ardilla, grave, robot, eco, reversa, rapido, lento, radio, estadio. Atajos: `.ardilla` `.robot` `.grave` `.eco` |
| `.dado` `.moneda` `.elige` `.bola` `.ppt` | Juegos rápidos |
| `.encuesta ¿Qué comemos? \| Pizza \| Sushi` | Encuesta de WhatsApp |
| `.recuerda 30m sacar la ropa` | Recordatorio (`m`, `h`, `d`; `.recuerda lista`, `.recuerda borrar 1`). Se guardan aunque reinicies el bot |
| `.calc 15*4+20` | Calculadora |
| `.clima Santiago` | Clima de hoy y 3 días más ([open-meteo](https://open-meteo.com), sin clave) |
| `.cambio 100 usd clp` · `.dolar` | Cambio de moneda ([open.er-api.com](https://open.er-api.com), sin clave) |
| `.stats` | Tus stickers y descargas, con nivel 🏆 |

Para un comando nuevo con varios subcomandos en un mismo archivo, mira `commands/juegos.js`: `module.exports` puede ser una lista.

### 🧰 Más herramientas

| Comando | Qué hace |
|---|---|
| `.s` con una **foto** | Sticker normal (también `fit` y nombre) |
| `.img` (respondiendo a un sticker) | Lo convierte en foto PNG (solo stickers normales) |
| `.mp3` (respondiendo a un video, nota de voz o sticker con sonido) | Te manda el audio en MP3 |
| `.qr <texto o link>` | Genera un código QR |
| `.ping` | Estado: versión, tiempo encendido, yt-dlp y ffmpeg |
| `.doctor` | Revisión completa (Node, ffmpeg, yt-dlp, espacio, memoria) con cómo arreglar cada problema |
| *(archivo sin comando)* | Menú "¿Qué quieres hacer?": respondes con el número |
| `... doc` | En descargas, `.mp3`, `.img` y `.efecto`: el resultado llega como documento |

### 🌐 Idioma (`.lang`)

| Comando | Qué hace |
|---|---|
| `.lang en` | El bot te habla en English |
| `.lang es` | Vuelve a español |

Cada chat tiene su propio idioma. El idioma inicial se cambia en `config.js` (`DEFAULT_LANG`) o con la variable `AKX_LANG=en`.

### 📥 Descargas (`.tt` `.yt` `.ig` `.x` `.dl`)

| Comando | Qué hace |
|---|---|
| `.yt <link>` | Descarga el video de YouTube (hasta 720p; si pesa mucho baja la calidad sola) |
| `.yt mp3 <link>` | Solo el audio, en MP3 🎧 |
| `.yt 360 <link>` | Calidad concreta (360, 480, 720, 1080) |
| `.tt <link>` | TikTok |
| `.ig <link>` | Reels y videos de Instagram |
| `.x <link>` | Videos y GIFs de X (Twitter) |
| `.dl <link>` | Detecta la red por el link |
| `.yt <link> s hd 0-8 Gato bailando` | Lo convierte en **sticker con sonido** (mismas opciones que `.s`) |

Los cinco comandos hacen lo mismo con cualquier link compatible (`.tt` con un link de YouTube también funciona); cambia la ayuda de cada uno. También puedes **responder a un mensaje que tenga el link** escribiendo solo `.yt` o `.yt mp3`.
Límites (en `config.js`): 50 MB y 20 minutos. Respeta los derechos de autor: descarga solo lo que puedas usar.
Usa [yt-dlp](https://github.com/yt-dlp/yt-dlp) y se hace pasar por Chrome (`--impersonate`) en TikTok, Instagram y X, porque bloquean lo que no parece un navegador. Para MP3 y para unir audio y video de YouTube necesita **ffmpeg** (en PC viene incluido; en Termux `pkg install ffmpeg`).

**Instagram** y **YouTube** a veces piden iniciar sesión o verificar que no eres un robot (sobre todo desde una IP de servidor). Se arregla con el `cookies.txt` del paso 3 de abajo. Instagram solo funciona con publicaciones que tengan video.

**Si una descarga da error de bloqueo (`Unexpected response from webpage request`, "bloqueó la descarga"…):**
1. Actualiza yt-dlp: `yt-dlp -U` (o `winget upgrade yt-dlp`, o `pip install -U yt-dlp`). Si sigue, prueba la versión de pruebas: `yt-dlp --update-to nightly`.
2. En PC usa el **ejecutable oficial** de yt-dlp (ya trae lo necesario para hacerse pasar por Chrome). Con pip: `pip install -U "yt-dlp[default,curl-cffi]"`.
   Para comprobarlo: `yt-dlp --list-impersonate-targets`; la fila de **Chrome** no debe decir `(unavailable)`.
3. Si la red sigue bloqueando tu conexión, exporta tus cookies de esa red (TikTok, YouTube, Instagram…) a un archivo `cookies.txt` (con una extensión como *Get cookies.txt LOCALLY*) y ponlo en la carpeta del bot. Se usa solo si existe y **nunca se sube a git** (está en `.gitignore`). No lo compartas: da acceso a tu sesión.
4. Reinicia el bot.

## 🤖 IA local (opcional)

El bot puede conversar y entender pedidos con una IA que corre **en tu propio equipo** (nada sale a internet). Viene **apagada**.

**Sin IA ya entiende pedidos simples** con palabras clave (español e inglés), si hay un archivo o un link:
- un video con el comentario _"pásalo a sticker redondo"_ → `.s circulo`
- _"hazme un sticker que diga hola con efecto neón"_ → `.attp neon hola` (este no necesita archivo)
- respondiendo a un audio: _"voz de ardilla"_ → `.efecto ardilla`
- _"descarga como documento https://vm.tiktok.com/…"_ → `.dl <link> doc`
- después del menú de un archivo: _"hazlo boomerang"_ → `.s boomerang` sobre ese archivo

Siempre avisa qué entendió (_🤖 Entendí: .s circulo_) antes de hacerlo.

**Activar la IA (Ollama):**
1. Instala Ollama: en PC desde [ollama.com/download](https://ollama.com/download); en Termux: `pkg install ollama` y luego `ollama serve &`
2. Descarga un modelo. Recomendado: `ollama pull qwen3:4b-instruct` (unos 2.5 GB, buen español, responde sin "pensar" en voz alta). En celulares con poca memoria prueba uno más chico, como `ollama pull qwen3:1.7b`.
3. En la carpeta del bot, en `config.local.json` (no se sube a GitHub), agrega:
   ```json
   { "ai": { "enabled": true, "url": "http://localhost:11434", "model": "qwen3:4b-instruct" } }
   ```
4. Reinicia el bot y escribe `.doctor`: debe decir _IA local: conectada_.

**Usarla en WhatsApp:**
| Comando | Qué hace |
|---|---|
| `.ia <pregunta>` | Responde una pregunta suelta |
| `.ia on` | Modo conversación en ese chat: le escribes normal, sin punto (recuerda los últimos 12 mensajes) |
| `.ia off` | Apaga el modo conversación |
| `.ia olvidar` | Borra la conversación de ese chat |
| `.ia` | Estado: si la IA está conectada y si el modo conversación está activo |

**Seguridad:** la IA nunca ejecuta nada por su cuenta. Solo puede *proponer* un comando que exista en el bot; el bot lo valida y lo corre por el camino normal (chat activado, permisos, límite por minuto). No puede usar `.akx` ni `.ia`. La IA también tiene su propio límite por minuto, y si no responde a tiempo el bot avisa _"La IA está apagada; los demás comandos siguen funcionando"_. El modo conversación nunca le contesta a lo que tú mandas a tus contactos.

## 🔄 Actualizaciones automáticas

Al iniciar, y luego cada 12 horas, el bot revisa solo:
- **yt-dlp**: se actualiza (lo que más se rompe cuando TikTok cambia algo).
- **El código del bot**: si hay cambios nuevos en este repo, los baja y se reinicia solo (sin cortar un sticker que esté haciendo).
- Si una versión necesita nuevas dependencias, las instala primero en una carpeta temporal. Si la instalación falla, conserva la versión anterior y volverá a intentar en la próxima revisión.

Reglas de seguridad: solo avanza con *fast-forward* desde `origin/main` de **tu copia clonada**, no toca nada si tienes cambios locales en los archivos del bot, y tu sesión (`auth/`) y chats activados (`data/`) nunca se tocan. Para que funcione tienes que haberlo instalado con `git clone` (no con el zip) y arrancarlo con `npm start` o `bash iniciar.sh`.

Se apaga con la variable `AUTO_UPDATE=off`:

```bash
AUTO_UPDATE=off npm start
```

> Quien activa esto confía en el repositorio del que clonó: lo que se publique ahí se ejecutará en su equipo. Si prefieres revisar cada cambio, apágalo y actualiza a mano con `git pull`.

## 🧩 Crear tu propio comando

Cada archivo de `commands/` es un comando y se carga solo al iniciar. Para hacer uno nuevo:

1. Copia `commands/_plantilla.js.txt` como `commands/micomando.js`.
2. Cambia el `name` y escribe lo que hace en `run(ctx)`.
3. Reinicia el bot. Ya funciona como `.micomando` y aparece en `.menu`.

```js
module.exports = {
  name: 'hola',
  category: 'other',          // grupo del menú: bot | sticker | download | other
  i18n: {                     // textos en cada idioma (si falta uno se usa español)
    es: { summary: 'Te saluda 👋', example: '.hola Ana', hi: '¡Hola, {name}! 👋' },
    en: { summary: 'Says hi 👋',   example: '.hola Ana', hi: 'Hi, {name}! 👋' },
  },
  async run(ctx) {
    await ctx.reply(ctx.t('hi', { name: ctx.args || '...' }));  // ctx.t = texto en el idioma del chat
  },
};
```

La plantilla explica todo lo que trae `ctx` (responder, reaccionar, descargar medios, mandar videos o stickers…). Los comandos nuevos heredan solos las reglas de seguridad: solo en chats privados y solo donde esté activado.

### 🔒 Extensiones privadas

¿Quieres comandos o cambios solo para ti, sin publicarlos? Ponlos en una carpeta `private/` dentro del bot: **nunca se sube a GitHub** (está en `.gitignore`) y las actualizaciones automáticas no la tocan.

- `private/commands/*.js` → comandos propios, igual que los de `commands/`.
- `private/index.js` → ganchos avanzados (mira la explicación en `core/extensions.js`).

### Estructura

```
index.js          arranque (actualizaciones + conexión)
launcher.js       lanzador que reinicia el bot al actualizarse
config.js         nombre del bot, autor de stickers, límites
commands/         un archivo por comando (.akx, .menu, .lang, .s, .yt, .tt, .ig, .x, ...)
core/             conexión, enrutador, idiomas (i18n + locales), chats activados, actualizador
lib/              herramientas: conversión de video, EXIF, descargador (yt-dlp), stickers
tests/            pruebas con un WhatsApp simulado  →  npm test
```

## 🔐 Privacidad

El repo no lleva datos personales: la sesión de WhatsApp (`auth/`), los chats activados (`data/`), tus números permitidos (`config.local.json`), tus extensiones privadas (`private/`) y tus cookies (`cookies.txt`) están en `.gitignore` y nunca se suben. Las pruebas (`npm test`) incluso revisan que no se cuele ningún número real ni correo en el código. Si haces un fork, no subas esas carpetas.

## ⚙️ Personalizar

Todo en `config.js`:

```js
BOT_NAME: 'AKX Bot',
STICKER_AUTHOR: 'AKX & CLD',       // autor que aparece en los stickers
DEFAULT_STICKER_NAME: 'AKX Bot',   // nombre si no escribes uno
DEFAULT_LANG: 'es',                // idioma inicial: 'es' o 'en'
MAX_DOWNLOAD_BYTES / MAX_DOWNLOAD_MINUTES  // límites de las descargas
```

También puedes pasar el número por variable de entorno para no escribirlo cada vez:

```bash
BOT_NUMBER=56912345678 bash iniciar.sh
```

## 🛠️ Problemas comunes

| Problema | Solución |
|---|---|
| `WhatsApp rechazó el código` | Revisa el número (con código de país, sin `+`) y espera 5–10 min antes de reintentar |
| `Sesión cerrada` | Borra la carpeta `auth` (`rm -rf auth`) y vuelve a vincular |
| `No encontré ffmpeg` | En Termux: `pkg install ffmpeg` |
| Las descargas dicen que falta yt-dlp | `pip install -U yt-dlp` |
| Una descarga deja de funcionar | Reinicia el bot (actualiza yt-dlp solo) y mira la sección de Descargas |
| `.yt mp3` falla | Falta ffmpeg (`pkg install ffmpeg` en Termux) |
| El bot no responde | ¿Escribiste `.akx on` en ese chat? ¿Es un chat privado? |

## 📄 Licencia

[MIT](LICENSE) © AkiraXleb

---

<a id="english"></a>
## 🇬🇧 English

**AKX Bot** is a modular, bilingual (ES/EN) WhatsApp bot you host yourself on an Android phone (Termux) or a PC.

- 🔊 Sound stickers from videos (`.s`), photos to stickers, stickers to photos (`.img`)
- ✨ Animated text stickers in 10 styles: `.attp neon Hello`, `.attp fire Hi` (see them all with `.styles`)
- 📥 Downloads from **TikTok, YouTube, Instagram and X** (video, MP3, quality, or straight to sticker)
- 🌐 Each chat picks its language: `.lang en` / `.lang es`
- 🧭 `.menu` with categories and examples, `.command help` for details, typo suggestions
- 🔒 Private chats only, and only where you type `.akx on`. **Never** in groups
- 🗣️ Ask in plain words: send a video with _"make it a round sticker"_; optional **local AI** (`.ia`, with [Ollama](https://ollama.com)) that chats and runs bot commands for you (see *IA local* above)
- ⏳ Bounded job queue (24 waiting jobs by default, `AKX_QUEUE`), 50 MB media limit, conversion and download timeouts, and a local AI concurrency limit (`AKX_AI_JOBS`).
- 🧩 Every command is one file in `commands/`; see [CONTRIBUTING](CONTRIBUTING.md)

**Quick start (PC):** install Node 20+ and Git, then `git clone https://github.com/AkiraXleb/akx-bot.git`, `cd akx-bot`, `npm install`, `npm start` and enter the bot's phone number to get the pairing code. Use a **secondary number**: the bot relies on an unofficial library, so use it at your own risk. The Spanish sections above have the full guide (Termux, cookies, auto-update, creating your own command).
