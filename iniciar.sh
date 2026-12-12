#!/data/data/com.termux/files/usr/bin/bash
# Evita que Android duerma Termux mientras el bot está prendido
command -v termux-wake-lock >/dev/null && termux-wake-lock
node launcher.js
