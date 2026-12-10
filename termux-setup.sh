#!/data/data/com.termux/files/usr/bin/bash
# Instalador de AKX StickerBot para Android (Termux)
set -e
echo "📦 Instalando Node.js y ffmpeg..."
pkg update -y
pkg install -y nodejs-lts ffmpeg
echo "📦 Instalando dependencias del bot..."
npm install --no-audit --no-fund --omit=optional
echo ""
echo "✅ Listo. Para iniciar el bot escribe:  ./iniciar.sh"
