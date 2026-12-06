@echo off
setlocal
echo Removing "openfolder:" URL protocol for current user...
reg delete "HKCU\Software\Classes\openfolder" /f >nul 2>nul
if errorlevel 1 (
  echo Protocol was not registered (or already removed).
) else (
  echo Done.
)
