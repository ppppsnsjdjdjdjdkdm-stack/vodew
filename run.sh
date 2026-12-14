#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "   كودكت • CodeCut v1.0.0 - التشغيل المحلي وفحص البيئة"
echo "=================================================="

check_cmd() {
  if command -v "$1" >/dev/null 2>&1; then
    echo "  [✓] $2 موجود: $(command -v "$1")"
    return 0
  else
    echo "  [✗] $2 مفقود"
    return 1
  fi
}

echo ""
echo "[1/3] فحص الأدوات الأساسية..."
check_cmd node "Node.js" || echo "      -> ثبّت Node.js 20+ من https://nodejs.org"
check_cmd python3 "Python 3" || echo "      -> ثبّت Python 3.10+ من https://python.org"
check_cmd ffmpeg "FFmpeg" || echo "      -> sudo apt install ffmpeg || brew install ffmpeg"
check_cmd ffprobe "FFprobe" || echo "      -> يأتي مع حزمة FFmpeg"
check_cmd auto-editor "Auto-Editor" || echo "      -> pip install auto-editor"
check_cmd manim "Manim" || echo "      -> pip install manim"
if npx --no-install hyperframes --version >/dev/null 2>&1 || command -v hyperframes >/dev/null 2>&1; then
  echo "  [✓] HyperFrames موجود"
else
  echo "  [✗] HyperFrames مفقود -> npm install -g hyperframes"
fi

echo ""
echo "[2/3] التحقق من حزم المشروع..."
if [ ! -d "node_modules" ]; then
  npm install
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "  [!] تم إنشاء ملف .env من .env.example — أضف GEMINI_API_KEY بداخله للتشغيل الكامل."
fi

echo ""
echo "[3/3] تشغيل استوديو كودكت على http://localhost:3000 ..."
npm run dev
