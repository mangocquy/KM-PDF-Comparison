@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === KM PDF Comparison: cai dat va dong goi file .exe ===
echo Thu muc lam viec: %CD%
if not exist package.json (
  echo Khong thay package.json. Hay GIAI NEN file zip ra mot thu muc truoc, roi chay lai build.bat trong thu muc do.
  pause & exit /b 1
)
where node >nul 2>nul || (echo Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi chay lai. & pause & exit /b 1)
call npm install || (echo npm install loi & pause & exit /b 1)
call npm run dist || (echo Build loi & pause & exit /b 1)
echo.
echo Xong! File nam o: %CD%\dist\KM-PDF-Comparison-Portable.exe
pause
