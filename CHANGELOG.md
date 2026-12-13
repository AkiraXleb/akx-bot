# Cambios / Changelog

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
