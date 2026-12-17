@echo off
setlocal
cd /d "%~dp0"
set "TK_NODE="
for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "$p=Get-Command node.exe -ErrorAction SilentlyContinue; if($p -and [int](& $p.Source -p 'process.versions.node.split(String.fromCharCode(46))[0]') -ge 24){$p.Source}else{Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | ForEach-Object { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' } | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1}"') do set "TK_NODE=%%i"
if not defined TK_NODE (
  echo Can cai Node.js 24 de chay ung dung.
  pause
  exit /b 1
)
echo Mo http://127.0.0.1:4794/apps/kiem-ke/ tren may nay.
echo Khoa quan ly: %LOCALAPPDATA%\ThienKim-KiemKe\khoa-quan-ly.txt
echo Chi dung che do Wi-Fi khi mang noi bo dang tin cay.
choice /C 12 /M "1 - Chi may nay, 2 - Dung chung Wi-Fi"
if errorlevel 2 (
  "%TK_NODE%" backend/local.cjs --lan
) else (
  "%TK_NODE%" backend/local.cjs
)
pause
