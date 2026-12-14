#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=================================================="
echo "   كودكت • CodeCut v1.0.0 - التشغيل المحلي"
echo "=================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "[✗] Node.js غير مثبت. يرجى تثبيته من https://nodejs.org"
  read -r -p "اضغط Enter للإغلاق..."
  exit 1
fi

echo "  [✓] Node.js $(node -v)"

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "  [!] تم إنشاء ملف .env من .env.example"
fi

if [ ! -d "node_modules" ]; then
  echo "  جاري تثبيت حزم المشروع..."
  npm install
fi

echo ""
echo "تشغيل استوديو كودكت على http://localhost:3000 ..."
(
  sleep 2
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "http://localhost:3000" >/dev/null 2>&1 || true
  fi
) &

npm run dev
