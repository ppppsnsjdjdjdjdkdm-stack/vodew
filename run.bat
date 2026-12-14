@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title CodeCut Studio - كودكت

echo ==================================================
echo    CodeCut Studio v1.0.0 - التشغيل المحلي
echo ==================================================
echo.

echo [1/4] التحقق من Node.js و npm...
where node >nul 2>nul
if errorlevel 1 (
  echo [X] Node.js غير مثبت على هذا الجهاز!
  echo     يرجى تحميله وتثبيته من: https://nodejs.org
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [X] مدير الحزم npm غير موجود في PATH!
  echo     يرجى إعادة تثبيت Node.js من: https://nodejs.org
  echo.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do echo   [OK] Node.js %%v

echo.
echo [2/4] التحقق من ملف الإعدادات (.env)...
if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo   [!] تم إنشاء ملف .env من .env.example
  )
) else (
  echo   [OK] ملف .env موجود
)

echo.
echo [3/4] التحقق من حزم المشروع (node_modules)...
if not exist "node_modules" (
  echo   جاري تثبيت الحزم لأول مرة، يرجى الانتظار...
  call npm install
  if errorlevel 1 (
    echo.
    echo [X] فشل تثبيت الحزم عبر npm install. تأكد من الاتصال بالإنترنت.
    pause
    exit /b 1
  )
) else (
  echo   [OK] الحزم مثبتة وجاهزة
)

echo.
echo [4/4] تشغيل الخادم وفتح واجهة الأداة في المتصفح...
echo   سيتم فتح http://localhost:3000 تلقائياً خلال ثوانٍ...
echo   (اترك هذه النافذة مفتوحة أثناء استخدام الأداة)
echo.

start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"

if exist "node_modules\tsx\dist\cli.mjs" (
  node "node_modules\tsx\dist\cli.mjs" server.ts
) else (
  call npm run dev
)

if errorlevel 1 (
  echo.
  echo [X] توقف الخادم بسبب خطأ. راجع الرسالة بالأعلى.
  pause
  exit /b 1
)

pause
