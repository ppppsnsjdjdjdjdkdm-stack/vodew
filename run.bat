@echo off
chcp 65001 > nul
echo ==================================================
echo    كودكت • CodeCut v1.0.0 - التشغيل المحلي وفحص البيئة
echo ==================================================
echo.
echo [1/3] فحص الأدوات الأساسية...

where node >nul 2>nul && (echo   [✓] Node.js موجود) || (echo   [✗] Node.js مفقود - حمّله من https://nodejs.org)
where python >nul 2>nul && (echo   [✓] Python 3 موجود) || (echo   [✗] Python 3 مفقود - حمّله من https://python.org)
where ffmpeg >nul 2>nul && (echo   [✓] FFmpeg موجود) || (echo   [✗] FFmpeg مفقود - winget install Gyan.FFmpeg)
where ffprobe >nul 2>nul && (echo   [✓] FFprobe موجود) || (echo   [✗] FFprobe مفقود - يأتي مع حزمة FFmpeg)
where auto-editor >nul 2>nul && (echo   [✓] Auto-Editor موجود) || (echo   [✗] Auto-Editor مفقود - pip install auto-editor)
where manim >nul 2>nul && (echo   [✓] Manim موجود) || (echo   [✗] Manim مفقود - pip install manim)
where hyperframes >nul 2>nul && (echo   [✓] HyperFrames موجود) || (echo   [✗] HyperFrames مفقود - npm install -g hyperframes)

echo.
echo [2/3] التحقق من حزم المشروع...
if not exist node_modules (
  call npm install
)

if not exist .env (
  if exist .env.example copy .env.example .env >nul
  echo   [!] تم إنشاء ملف .env — ضع GEMINI_API_KEY بداخله لتفعيل الذكاء الاصطناعي.
)

echo.
echo [3/3] تشغيل استوديو كودكت على http://localhost:3000 ...
call npm run dev
pause
