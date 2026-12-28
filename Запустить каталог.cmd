@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
if not exist "server.mjs" (
  echo Распакуйте весь архив в одну папку и запустите каталог из неё.
  pause
  exit /b 1
)
if exist "runtime\node.exe" (
  "runtime\node.exe" server.mjs --open
) else (
  where.exe node.exe >nul 2>nul
  if errorlevel 1 (
    echo Для просмотра товаров нужен Node.js. Распакуйте переносную версию
    echo каталога вместе с папкой runtime или установите Node.js с https://nodejs.org/
    pause
    exit /b 1
  )
  node.exe server.mjs --open
)
if errorlevel 1 pause
