# AKX Bot — guía para Claude Code

## ⛔ REGLAS PRINCIPALES (nunca romper)
1. **Nada de información personal en el repo:** números reales, correos, nombres reales ni rutas de la PC del dueño.
   Nunca commitear `auth/`, `data/`, `cookies.txt`, `config.local.json` ni `private/`. **Antes de cada commit, revisar `git status`.**
2. **El repo público NUNCA debe permitir usar el bot en grupos, canales, estados ni difusión**, ni tener código, textos o
   documentación que lo mencionen o lo faciliten. Lo que sea solo del dueño va en `private/` (local, nunca se sube).
3. **La IA local sí es pública** (documentada en el README); lo que no es público es cualquier cosa de grupos.

Bot de WhatsApp modular y bilingüe (ES/EN) hecho con **Baileys 7** (ESM, cargado con `import()`) + **ffmpeg** + **yt-dlp**.
Corre en Windows (pm2, archivos de `windows/`) y en Android (Termux). El dueño del repo habla **español**: responde y escribe commits en español.

## Comandos
- `npm test` → pruebas con un WhatsApp simulado (`node --test`). **Deben pasar antes de cada commit.**
- `npm start` → `launcher.js`, que corre `index.js` y lo reinicia cuando sale con código 42 (auto-actualización).
- CI: `.github/workflows/test.yml` (Node 20 y 22, con ffmpeg de apt).

## Estructura
- `index.js` arranque (actualizador + conexión) · `launcher.js` reinicio · `config.js` ajustes
- `core/bot.js` **enrutador** (`createHandler`, exportado para pruebas) · `core/connection.js` conexión, vinculación y reconexión progresiva
- `core/commands.js` carga `commands/*.js` (y `private/commands/*.js`), arma el `.menu` por categorías y sugiere comandos
- `core/i18n.js` + `core/locales.js` textos generales ES/EN · `core/chats.js` chats activos e idioma por chat
- `core/updater.js` auto-actualización (git ff-only, npm, yt-dlp) · `core/ratelimit.js` · `core/stats.js` · `core/reminders.js` · `core/extensions.js`
- `core/jobs.js` fila de trabajos (`ctx.tracked`) · `core/filemenu.js` menú "¿Qué quieres hacer?" al mandar un archivo sin comando
- `core/media.js` recepción limitada de archivos por streaming · `core/json-store.js` escritura atómica de datos JSON
- `core/intent.js` pedidos con palabras SIN IA (palabras clave + archivo/link → comando)
- IA local: `lib/ai.js` (Ollama, apagada por defecto, `config.AI`) · `core/assistant.js` (prompt, JSON `{"command","args"}`, `BLOCKED`) · `core/aichat.js` (`.ia on` e historial en `data/`) · `commands/ia.js`.
  La IA solo PROPONE: `runSuggested` en `core/bot.js` valida el comando y lo corre con `dispatch`. Las pruebas usan un Ollama simulado (`fakeOllama`).
- Comandos con `files: true` aceptan `doc` (primera o última palabra) y `ctx.send` convierte video/foto/audio en documento
- `lib/converter.js` todo lo de ffmpeg (stickers, efectos, texto, voz) · `lib/stickers.js` · `lib/exif.js`
- `lib/textsticker.js` `.ttp` y `.attp` con estilos (`STYLES` + `BUILD`: un `-filter_complex` por estilo sobre un lienzo transparente).
  Prueba varias calidades hasta quedar bajo 500 KB y marca los fotogramas "sin mezcla" (`replaceFrames`): el WebP animado de ffmpeg
  mezcla cada fotograma con el anterior y deja estelas cuando el texto se mueve. Si falta un filtro o el estilo falla → arcoíris/aparecer.
  **Nunca `fontsize` con expresión** en drawtext: el ffmpeg 8.0 de Ubuntu (el de CI) se cae (segfault). Para animar el tamaño: varios tamaños fijos con `enable`.
- `lib/downloader.js` yt-dlp (TikTok/YouTube/Instagram/X) · `lib/download-command.js` fábrica de comandos de descarga
- `commands/*.js` un archivo por comando (o una lista: ver `commands/juegos.js`); plantilla en `commands/_plantilla.js.txt`

## Reglas del proyecto (no romper)
1. **Privacidad:** nunca commitear `auth/`, `data/`, `cookies.txt`, `config.local.json` ni `private/` (están en `.gitignore`).
   Nada de números reales, correos ni nombres reales en el código: hay una prueba que lo vigila. Usa números de ejemplo como `56912345678`.
2. **Solo chats privados** activados con `.akx on`. El repo público nunca responde en grupos, canales, estados ni difusión.
   `core/extensions.js` permite extensiones locales en `private/`: no las borres ni las asumas presentes. Las pruebas públicas pasan `ext: {}`.
3. **Bilingüe:** todo texto al usuario va en `i18n.es` **y** `i18n.en` del comando (o en `core/locales.js`) y se usa con `ctx.t('clave', {var})`.
   Ayudas en lenguaje simple, con pasos numerados (los usuarios no son técnicos).
4. Comandos pesados llevan `heavy: true` (límite por minuto). Trabajos largos van dentro de `ctx.tracked()`.
5. **Procesos externos:** `spawn` con array de argumentos, **sin shell**, siempre `windowsHide: true` (si no, pm2 en Windows abre ventanas). Links a yt-dlp después de `--`.
6. ffmpeg: rutas sin `:` en filtros (se trabaja con `cwd` en una carpeta temporal y archivos relativos, ver `textFilters`/`videoGraph`). Se prefiere un ffmpeg con `drawtext`.
7. Errores para el usuario: lanzar con `e.i18n = 'err.CODIGO'` (+ `e.vars`) y el enrutador los traduce.
8. Cada cambio: prueba en `tests/handler.test.js`, subir versión en `package.json` y una entrada en `CHANGELOG.md`. Commits en español.

## Plan (próximas versiones)
- ✅ **v1.5 — experiencia (hecho en 1.5.0):** menú según el archivo recibido (mandas un video sin comando → "¿Qué quieres hacer? 1. Sticker 2. Audio…", respuesta con número),
  cola de trabajos con progreso ("⏳ 2 en espera"), `.doctor` (revisa ffmpeg/yt-dlp/node/espacio), opción de recibir resultados como documento.
- ✅ **v1.6 (hecho en 1.6.0):** pedidos con palabras sin IA + IA local opcional con Ollama (`.ia`).
- **v1.7 — herramientas (solo ffmpeg/npm):** video `.comprimir 10mb` `.convertir` `.cortar 0:10 0:25` `.gif` `.frame 0:05`;
  audio `.normalizar` `.limpiar` `.silencios`; stickers `.pack` (varios de un video); imágenes `.tamaño` `.leerqr` `.info` `.privacidad`;
  PDF `.pdf` `.unirpdf` `.separarpdf` (pdf-lib).
- Más adelante / opcional: OCR (Tesseract), quitar fondo (rembg), subtítulos (Whisper.cpp), LM Studio como alternativa a Ollama.
- Descartado por ahora: Shazam (APIs de pago/no oficiales), Demucs, upscale/restauración con IA, `.unzip` (riesgo de seguridad).
