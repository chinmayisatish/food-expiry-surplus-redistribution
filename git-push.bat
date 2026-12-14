@echo off
REM ============================================================
REM RePlate — Push to GitHub
REM Run this after setup.bat succeeds and app is working locally.
REM ============================================================

set LOGFILE=%~dp0git_log.txt
echo RePlate Git Push — %DATE% %TIME% > "%LOGFILE%"

echo.
echo [1/4] Checking git status...
git -C "%~dp0" status >> "%LOGFILE%" 2>&1

echo [2/4] Staging all changes...
git -C "%~dp0" add -u >> "%LOGFILE%" 2>&1
git -C "%~dp0" add -- DEPLOYMENT.md git-push.bat package-lock.json setup.bat src/types.ts tsconfig.node.json >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [FAILED] git add. See git_log.txt
    goto :error
)
echo [OK] Files staged.

echo [3/4] Committing...
git -C "%~dp0" commit -m "RePlate: fix schema.sql, add types.ts, tsconfig.node.json, api/index.ts, update DB_NAME to replate" >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [NOTE] Nothing new to commit, or commit failed — check git_log.txt
)
echo [OK] Commit done (or nothing new to commit).

echo [4/4] Pushing to GitHub...
git -C "%~dp0" push origin main >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [FAILED] git push. See git_log.txt
    goto :error
)
echo.
echo ============================================================
echo   [OK] Pushed to GitHub successfully.
echo   Check: https://github.com/chinmayisatish/food-expiry-surplus-redistribution
echo ============================================================
echo.
pause
goto :eof

:error
echo.
echo ============================================================
echo   Git push failed. Paste git_log.txt contents to Kiro.
echo ============================================================
pause
exit /b 1
