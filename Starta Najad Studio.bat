@echo off
setlocal
title Najad Studio
cd /d "%~dp0" || goto error
chcp 65001 >nul
set "url=http://127.0.0.1:4173/"
where node.exe >nul 2>nul
if errorlevel 1 (
    echo Node.js saknas. Installera Node.js och starta sedan filen igen.
    goto error
)

node tools/needs-build.mjs
if errorlevel 1 (
    if not exist "node_modules\vite\bin\vite.js" (
        echo Programfiler saknas. Kör npm ci i projektmappen.
        goto error
    )
    echo Bygger Najad Studio...
    call npm.cmd run build
    if errorlevel 1 goto error
)

rem Reuse the same origin so the browser can find the saved project.
node -e "fetch('%url%manifest.webmanifest',{signal:AbortSignal.timeout(2000)}).then(r=>r.json()).then(m=>process.exit(m.name==='Najad Studio'?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
    echo Najad Studio körs redan på %url%
    if /i not "%~1"=="--test" start "" "%url%"
    exit /b 0
)

if not exist "node_modules\vite\bin\vite.js" (
    echo Programfiler saknas. Kör npm ci i projektmappen.
    goto error
)

echo Startar Najad Studio på %url%
echo Låt fönstret vara öppet medan du arbetar. Stäng det för att stoppa servern.
set "openFlag=--open"
if /i "%~1"=="--test" set "openFlag="
node "node_modules\vite\bin\vite.js" preview --host 127.0.0.1 --port 4173 --strictPort %openFlag%
if not errorlevel 1 exit /b 0

:error
echo Najad Studio kunde inte starta. Se meddelandet ovan.
if /i not "%~1"=="--test" pause
exit /b 1
