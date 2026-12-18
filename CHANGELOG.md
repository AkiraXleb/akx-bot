# Cambios / Changelog

## 1.6.4
- 🛡️ Reconexión progresiva con un solo socket; al perder una sesión se detienen los reintentos y las notificaciones repetidas no se ejecutan dos veces.
- 📦 Los trabajos pesados ocupan un lugar en la cola desde la descarga hasta el envío. Cola con capacidad máxima y límites de tamaño y tiempo para los archivos y ffmpeg.
- ⏰ Envío de recordatorios sin ciclos superpuestos. Si el chat está desactivado, quedan pendientes hasta reactivarlo.
- 💾 Escritura atómica de los archivos JSON y registro recuperable de las actualizaciones. Las nuevas dependencias se preparan antes de reemplazar las existentes; si fallan, se conserva la versión previa.
- 🤖 Límite global de consultas simultáneas a Ollama para evitar saturar el equipo.
- 🧪 Pruebas de reconexión, saturación, descargas parciales, guardado y recuperación de actualizaciones.

## 1.6.3
- 🐛 `.attp latido` fallaba en el ffmpeg 8.0 de Ubuntu: el tamaño de letra animado lo hacía caerse (segfault) y salía el estilo arcoíris. Ahora usa varios tamaños fijos que se van turnando; probado también con ffmpeg 8.0.1 (apt) y 8.1 de Linux
- 🩺 Si un estilo falla en un ffmpeg, queda anotado en el registro (antes se cambiaba al estilo simple sin avisar)

## 1.6.2
- ✨ **`.attp` con 10 estilos** (`.attp <estilo> <texto>`, sin estilo = arcoíris como antes): `escribir` ⌨️, `tambalear` 〰️, `neon` 💡, `arcoiris` 🌈, `latido` 💓, `rebote` 🏀, `temblor` 📳, `glitch` 📺, `fuego` 🔥 y `aparecer` 🌫️ (también en inglés: `type`, `wobble`, `pulse`, `fire`, `fade`…). Todo con ffmpeg (`lib/textsticker.js`)
- 🎨 `.estilos` (o `.attp estilos`) manda una muestra de cada estilo con su nombre
- 📦 Los stickers animados de texto quedan siempre bajo 500 KB (antes un texto largo con `.attp` podía pasarse) y ya no se corta el final de los textos largos: las líneas se alargan y la letra se achica
- 🐛 Arreglo: el texto que se mueve ya no deja estelas (los fotogramas del WebP se marcan "sin mezcla")
- 🛟 Si el ffmpeg no tiene algún filtro o un estilo falla, sale uno simple en vez de un error
- 🗣️ Las reglas sin IA y la IA entienden _"hazme un sticker que diga hola con efecto neón"_ → `.attp neon hola`

## 1.6.1
- 🎱 `.bola` con IA: si la IA local está conectada, responde ella como bola mágica (corta, mística y divertida, en el idioma del chat). Si está apagada, tarda o falla, usa las frases de siempre, sin mostrar error. Cuenta para el límite por minuto de la IA
- 📘 `CLAUDE.md`: sección de reglas principales (privacidad y alcance del repo público)

## 1.6.0
- 🗣️ **Pedidos con palabras, sin IA** (`core/intent.js`): _"pásalo a sticker redondo"_ con un video → `.s circulo`; _"solo el audio"_ → `.mp3`; _"descarga <link>"_ → `.dl`. Funciona con el archivo del mensaje, el citado o el del último menú, y avisa _"🤖 Entendí: …"_
- 🤖 **IA local opcional con Ollama** (`.ia`, apagada por defecto, se activa en `config.local.json`): `.ia pregunta`, modo conversación `.ia on`/`.ia off` con historial corto por chat, `.ia olvidar`
- 🔐 La IA solo propone comandos (JSON); el bot los valida y los corre por el enrutador normal. No puede usar `.akx` ni `.ia`, tiene límite por minuto y tiempo máximo; si no responde: _"La IA está apagada; los demás comandos siguen funcionando"_
- 🩺 `.doctor` dice si la IA local está conectada y con qué modelo

## 1.5.2
- 🎯 Menú según el archivo: si respondes con el número **citando** un menú (o el archivo), se usa ese y no el último que se abrió. Se recuerdan hasta 10 menús por chat

## 1.5.1
- 🪞 **Chat contigo mismo:** si usas el bot en tu propio número, tus archivos en tu chat contigo mismo ya abren el menú "¿Qué quieres hacer?" y puedes elegir con el número. Lo que mandas a tus contactos sigue sin abrir el menú
- 💬 Un archivo con el comentario "." (o un texto que no es un comando) también abre el menú
- 🔁 El bot anota el id de todo lo que manda, para no responderse nunca a sí mismo

## 1.5.0
- 🤔 **Menú según el archivo:** mandas un video, foto, audio o sticker sin comando y el bot pregunta "¿Qué quieres hacer?" (1. Sticker 2. Audio…); respondes con el número. Lo que tú mandas a tus contactos no lo activa; se apaga con `AKX_FILE_MENU=0`
- ⏳ **Fila de trabajos:** máx 2 trabajos pesados a la vez (`AKX_JOBS`); si hay que esperar, avisa el puesto y edita ese mensaje cuando empieza
- 🩺 **`.doctor`:** revisa Node, ffmpeg (y si escribe texto), yt-dlp (y si está viejo), espacio y memoria, con el comando para arreglar cada cosa
- 📄 **Resultados como documento:** agrega `doc` a las descargas, `.mp3`, `.img` o `.efecto` (llega sin la compresión de WhatsApp)

## 1.4.2
- 🤖 `CLAUDE.md` con la guía del proyecto para Claude Code
- 🧪 Elige un ffmpeg que sepa escribir texto (el ffmpeg-static de Linux no trae `drawtext`): arregla `.meme`/`.ttp` en Linux y las pruebas de GitHub

## 1.4.1
- ▶️ YouTube: si responde 403, reintenta con otros clientes (android, default sin android_sdkless, ios/tv)

## 1.4.0
- 🔒 Extensiones privadas: carpeta `private/` (comandos y ganchos propios que nunca se suben a GitHub)

## 1.3.3
- 🖼️ Fotos: `.meme`, `byn`, `circulo` e `izq/der` ahora funcionan también con fotos (antes solo se usaba el recorte)
- ⭕ `circulo` hecho con una máscara PNG: funciona en cualquier ffmpeg, también en Windows
- ▶️ YouTube: yt-dlp usa Node como motor de JavaScript (YouTube lo exige desde yt-dlp 2025.11)

## 1.3.2
- 🔑 Ya no pide el número al iniciar si la sesión se vinculó con QR; en segundo plano nunca se queda esperando que escribas

## 1.3.1
- 🪟 Windows: el bot en segundo plano ya no abre ventanas de consola (que al cerrarlas se volvían a abrir)

## 1.3.0
- ✨ Efectos de sticker: `rapido`/`lento`/`2x`, `reversa`, `boomerang`, `byn`, `circulo`
- 😂 `.meme` (texto arriba/abajo en foto o video) y `.ttp` / `.attp` (stickers de texto)
- 🎙️ `.efecto` con 9 efectos de voz y atajos (`.ardilla`, `.robot`, `.grave`, `.eco`)
- 🎮 `.dado`, `.moneda`, `.elige`, `.bola`, `.ppt`, `.encuesta`
- 🧰 `.recuerda`, `.calc`, `.clima`, `.cambio` / `.dolar`, `.stats` con niveles
- 📖 Menú más corto, por categorías (Stickers, Descargas, Audio, Diversión, Herramientas, Bot)

## 1.2.0
- ✂️ **Elegir qué parte del video se queda** al recortar a cuadrado: `.s izq`, `.s der`, `.s arriba`, `.s abajo`, `.s x30`, `.s y70`
- 📖 Ayudas y menú reescritos para quien nunca usó el bot: guía "Empieza aquí" y pasos numerados en cada comando

## 1.1.0
- 🌐 Español e inglés por chat (`.lang`), menú por categorías con ejemplos y sugerencias de comando
- 📥 Descargas de YouTube, Instagram y X (`.yt` `.ig` `.x` `.dl`), con MP3, calidad y sticker (`s`)
- 🖼️ `.s` acepta fotos; `.img` (sticker → foto); `.mp3`; `.qr`; `.ping`
- 🛡️ Límite por minuto y lista de permitidos opcional (`AKX_ALLOWED`)
- 🧪 35 pruebas + CI en GitHub Actions

## 1.0.0
- 🧩 Estructura modular (`commands/`), actualizaciones automáticas
- 🔊 Stickers con sonido, nombre personalizado, descargas de TikTok
