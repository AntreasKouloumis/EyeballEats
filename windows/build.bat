@echo off
title Build EyeballEats
cd /d "%~dp0"
rem Builds EyeballEats.exe in the project folder with the .NET SDK, then starts it. "build.bat ci" only builds.
where dotnet >nul 2>nul
if errorlevel 1 (
  echo The .NET SDK was not found. Install version 9 or newer from https://dotnet.microsoft.com/download
  goto failed
)
dotnet publish EyeballEats.csproj -c Release -o bin\out -v q -nologo
if errorlevel 1 goto failed
rem A running EyeballEats would hold on to its file
if exist ..\EyeballEats.exe ..\EyeballEats.exe --quit
rem It needs a moment to let go, so the copy tries for ten seconds
set tries=0
:copy
copy /y bin\out\EyeballEats.exe ..\EyeballEats.exe >nul 2>nul
if not errorlevel 1 goto copied
set /a tries+=1
if %tries% geq 10 goto failed
ping -n 2 127.0.0.1 >nul
goto copy
:copied
if /i "%~1"=="ci" exit /b 0
start "" "%~dp0..\EyeballEats.exe"
exit /b 0
:failed
if /i "%~1"=="ci" exit /b 1
echo.
echo The build failed, see the messages above.
pause
exit /b 1
