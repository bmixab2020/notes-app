@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
set "VBS=%SCRIPT_DIR%open-in-explorer.vbs"

if not exist "%VBS%" (
  echo ERROR: open-in-explorer.vbs not found next to this script.
  echo Expected: %VBS%
  exit /b 1
)

echo Registering "openfolder:" URL protocol for current user...
reg add "HKCU\Software\Classes\openfolder" /ve /d "URL:Open Folder Protocol" /f >nul
reg add "HKCU\Software\Classes\openfolder" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\openfolder\shell\open\command" /ve /d "wscript.exe \"%VBS%\" \"%%1\"" /f >nul

if errorlevel 1 (
  echo ERROR: Failed to register protocol.
  exit /b 1
)

echo.
echo Done. Links like openfolder:C:\path will open in File Explorer.
echo You can test by clicking a local path link in the notes app.
