#!/data/data/com.termux/files/usr/bin/bash
# Instalador de AKX StickerBot para Android (Termux)
set -e
echo "📦 Instalando Node.js y ffmpeg..."
pkg update -y
pkg install -y nodejs-lts ffmpeg python
echo "📦 Instalando dependencias del bot..."
npm install --no-audit --no-fund --omit=optional
echo "📦 Instalando yt-dlp (para descargar de TikTok)..."
pip install -U yt-dlp || echo "⚠️ No se pudo instalar yt-dlp; el bot funciona igual, pero sin .tt. Reintenta: pip install -U yt-dlp"
echo ""
echo "✅ Listo. Para iniciar el bot escribe:  ./iniciar.sh"
