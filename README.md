<p align="center">
  <img src="assets/logo.png" alt="AKX StickerBot" width="200">
</p>

<h1 align="center">AKX StickerBot 🎬➡️🔊</h1>

Bot de WhatsApp que convierte videos en **stickers con sonido**. Lo montas en tu casa, en tu propio celular Android (con Termux) o en un PC.

Hecho por **AkiraXleb** con **Claude**.

- 🔊 Stickers animados con el audio del video incluido (los nuevos *sound stickers* de WhatsApp)
- 🏷️ Nombre personalizado para cada sticker
- 🎵 Descarga videos de TikTok, o los convierte directo en sticker
- 📱 Corre en Android sin PC (Termux)
- 🔒 Solo funciona en chats privados y solo donde lo actives con `.akx on`
- 🚫 **Nunca** responde en grupos, comunidades, canales, estados ni listas de difusión

> ⚠️ **Aviso:** usa [Baileys](https://github.com/WhiskeySockets/Baileys), una librería **no oficial** de WhatsApp. WhatsApp podría suspender el número que la usa. Lo más seguro es usar un **número secundario** para el bot. Úsalo bajo tu propia responsabilidad.

---

## 📱 Instalación en Android (Termux)

1. Instala **Termux** desde **[F-Droid](https://f-droid.org/packages/com.termux/)** (la versión de Play Store está desactualizada y falla).
2. Abre Termux y ejecuta:

```bash
pkg update -y && pkg install -y git
git clone https://github.com/AkiraXleb/akx-stickerbot.git
cd akx-stickerbot
bash termux-setup.sh
```

3. Inicia el bot:

```bash
bash iniciar.sh
```

**Para que Android no lo cierre:** en Ajustes, quita la optimización de batería para Termux y deja su notificación activa.

## 💻 Instalación en PC (Windows / Linux / Mac)

Necesitas [Node.js](https://nodejs.org) 20 o superior y [Git](https://git-scm.com). Para la descarga de TikTok, además [yt-dlp](https://github.com/yt-dlp/yt-dlp) (`pip install -U yt-dlp`); sin él, todo lo demás funciona igual.

```bash
git clone https://github.com/AkiraXleb/akx-stickerbot.git
cd akx-stickerbot
npm install
npm start
```

En PC, ffmpeg viene incluido automáticamente.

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

## 🎬 Comandos de stickers

Manda un video (o responde a uno) con:

| Comando | Qué hace |
|---|---|
| `.s` | Sticker con sonido (5 s, recortado al centro) |
| `.s fit` | Video entero, con bordes |
| `.s 3-8` | Del segundo 3 al 8 (máx 10 s) |
| `.s hd` | Más fluido (hasta 1 MB; puede no verse en algunos celulares) |
| `.s mudo` | Sin sonido |
| `.s mp4` | Además manda el MP4 512×512 |
| `.s Gato bailando` | Le pone nombre al sticker |
| `.s hd 0-8 Gato bailando` | Todo combinado (**el nombre va al final**) |
| `.s ayuda` | Muestra la ayuda |

Quien recibe el sticker lo toca para escuchar el sonido. Necesita una versión de WhatsApp que ya tenga los stickers con sonido; si no, le llega como sticker normal.

**Tip:** mientras más corto el clip, más FPS. WhatsApp limita el peso de los stickers animados a ~500 KB.

## 🎵 TikTok

| Comando | Qué hace |
|---|---|
| `.tt <link>` | Descarga el video y te lo manda |
| `.tt <link> s` | Lo convierte en sticker con sonido |
| `.tt <link> s hd 0-8 Gato bailando` | Con las mismas opciones que `.s` |

También puedes **responder a un mensaje que tenga el link** escribiendo solo `.tt` o `.tt s`.
Solo acepta links de `tiktok.com`. Respeta los derechos de autor: descarga solo lo que puedas usar.
Usa [yt-dlp](https://github.com/yt-dlp/yt-dlp) y se hace pasar por Chrome (`--impersonate`), porque TikTok bloquea las descargas que no parecen de un navegador.

**Si da el error `Unexpected response from webpage request` o "TikTok bloqueó la descarga":**
1. Actualiza yt-dlp: `yt-dlp -U` (o `winget upgrade yt-dlp`, o `pip install -U yt-dlp`). Si sigue, prueba la versión de pruebas: `yt-dlp --update-to nightly`.
2. En PC usa el **ejecutable oficial** de yt-dlp (ya trae lo necesario para hacerse pasar por Chrome). Con pip: `pip install -U "yt-dlp[default,curl-cffi]"`.
   Para comprobarlo: `yt-dlp --list-impersonate-targets`; la fila de **Chrome** no debe decir `(unavailable)`.
3. Si TikTok sigue bloqueando tu conexión, exporta tus cookies de TikTok a un archivo `cookies.txt` (con una extensión como *Get cookies.txt LOCALLY*) y ponlo en la carpeta del bot. Se usa solo si existe y **nunca se sube a git** (está en `.gitignore`). No lo compartas: da acceso a tu sesión.
4. Reinicia el bot.

## 🔄 Actualizaciones automáticas

Al iniciar, y luego cada 12 horas, el bot revisa solo:
- **yt-dlp**: se actualiza (lo que más se rompe cuando TikTok cambia algo).
- **El código del bot**: si hay cambios nuevos en este repo, los baja y se reinicia solo (sin cortar un sticker que esté haciendo).

Reglas de seguridad: solo avanza con *fast-forward* desde `origin/main` de **tu copia clonada**, no toca nada si tienes cambios locales en los archivos del bot, y tu sesión (`auth/`) y chats activados (`data/`) nunca se tocan. Para que funcione tienes que haberlo instalado con `git clone` (no con el zip) y arrancarlo con `npm start` o `bash iniciar.sh`.

Se apaga con la variable `AUTO_UPDATE=off`:

```bash
AUTO_UPDATE=off npm start
```

> Quien activa esto confía en el repositorio del que clonó: lo que se publique ahí se ejecutará en su equipo. Si prefieres revisar cada cambio, apágalo y actualiza a mano con `git pull`.

## ⚙️ Personalizar

Al inicio de `index.js`:

```js
const STICKER_AUTHOR = 'AKX & CLD';  // autor que aparece en los stickers
const DEFAULT_NAME = 'AKX StickerBot';      // nombre si no escribes uno
const PREFIX = '.s';                        // comando para crear stickers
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
| `.tt` dice que falta yt-dlp | `pip install -U yt-dlp` |
| `.tt` deja de funcionar | Reinicia el bot (actualiza yt-dlp solo) y mira la sección TikTok |
| El bot no responde | ¿Escribiste `.akx on` en ese chat? ¿Es un chat privado? |

## 📄 Licencia

[MIT](LICENSE) © AkiraXleb
