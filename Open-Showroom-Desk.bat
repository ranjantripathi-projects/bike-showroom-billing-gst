@echo off
rem Opens Showroom Desk in its own window (Microsoft Edge app mode). Falls back to Chrome, then the default browser.
rem The folder path is turned into a file:/// web address: backslashes become "/", and spaces and "#"
rem are encoded, so a folder such as "C:\Users\Name\Downloads\Bike showroom" opens correctly.
setlocal EnableDelayedExpansion
set "APP=%~dp0index.html"
set "URL=!APP:\=/!"
set "URL=!URL: =%%20!"
set "URL=!URL:#=%%23!"
set "URL=file:///!URL!"
where msedge >nul 2>nul && (start "" msedge --app="!URL!" & exit /b)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="!URL!" & exit /b)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="!URL!" & exit /b)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="!URL!" & exit /b)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app="!URL!" & exit /b)
start "" "%APP%"
