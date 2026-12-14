@echo off
setlocal
REM ============================================================
REM RePlate — Setup Script v2
REM npm install is skipped (already done).
REM Runs database setup from schema.sql onward.
REM Results saved to setup_log.txt
REM Demo data is skipped by default. Set RUN_DEMO_SEED=YES to opt in.
REM ============================================================

set LOGFILE=%~dp0setup_log.txt
set MYSQL_EXE="C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
set DB=replate

echo RePlate Setup v2 — %DATE% %TIME% > "%LOGFILE%"
echo. >> "%LOGFILE%"

REM --- Read DB_PASSWORD from .env ---
set DB_PASSWORD=
for /f "usebackq tokens=1,* delims==" %%A in ("%~dp0.env") do (
    if "%%A"=="DB_PASSWORD" set DB_PASSWORD=%%B
)

if "%DB_PASSWORD%"=="" (
    echo ERROR: DB_PASSWORD not found in .env >> "%LOGFILE%"
    echo ERROR: DB_PASSWORD is empty. Open .env and set it.
    pause & exit /b 1
)
if "%DB_PASSWORD%"=="ENTER_YOUR_MYSQL_PASSWORD_HERE" (
    echo ERROR: DB_PASSWORD still placeholder >> "%LOGFILE%"
    echo ERROR: Replace the placeholder in .env with your real password.
    pause & exit /b 1
)

echo DB_PASSWORD found (not shown). >> "%LOGFILE%"
set "MYSQL_PWD=%DB_PASSWORD%"
echo [OK] Password loaded from .env
echo.

REM ============================================================
REM STEP 1: Ensure database exists
REM ============================================================
echo [1/5] Ensuring database 'replate' exists...
echo --- 01_create_database.sql --- >> "%LOGFILE%"
%MYSQL_EXE% -u root < "%~dp0database\01_create_database.sql" >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [FAILED] 01_create_database.sql — see setup_log.txt
    echo FAILED: 01_create_database.sql >> "%LOGFILE%"
    goto :show_error
)
echo [OK] Database ready.

REM ============================================================
REM STEP 2: Create tables safely (IF NOT EXISTS)
REM ============================================================
echo [2/5] Creating tables (safe — existing data preserved)...
echo --- schema.sql --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% < "%~dp0database\schema.sql" >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [FAILED] schema.sql — see setup_log.txt
    echo FAILED: schema.sql >> "%LOGFILE%"
    goto :show_error
)
echo [OK] Tables and indexes ready.

REM ============================================================
REM STEP 3: Install views, triggers, stored procedures
REM ============================================================
echo [3/5] Installing views, triggers and stored procedures...
echo --- views_procedures_triggers.sql --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% < "%~dp0database\views_procedures_triggers.sql" >> "%LOGFILE%" 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [FAILED] views_procedures_triggers.sql — see setup_log.txt
    echo FAILED: views_procedures_triggers.sql >> "%LOGFILE%"
    goto :show_error
)
echo [OK] Views, triggers and stored procedures installed.

REM ============================================================
REM STEP 4: Optional demo data; never runs unless explicitly enabled.
REM ============================================================
echo [4/5] Checking optional demo seed...
if /I "%RUN_DEMO_SEED%"=="YES" (
    echo Demo seed explicitly enabled. >> "%LOGFILE%"
    echo --- seed_demo.sql --- >> "%LOGFILE%"
    %MYSQL_EXE% -u root %DB% < "%~dp0database\seed_demo.sql" >> "%LOGFILE%" 2>&1
    if errorlevel 1 (
        echo [WARNING] seed_demo.sql reported an error — see setup_log.txt
        echo WARNING: seed_demo.sql >> "%LOGFILE%"
    ) else (
        echo [OK] Demo data loaded.
    )
) else (
    echo [SKIPPED] Demo seed not enabled; existing records are left alone.
    echo SKIPPED: seed_demo.sql (set RUN_DEMO_SEED=YES to opt in) >> "%LOGFILE%"
)

REM ============================================================
REM STEP 5: Verify everything
REM ============================================================
echo [5/5] Verifying database objects...
echo. >> "%LOGFILE%"
echo --- TABLE COUNT --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT COUNT(*) AS table_count FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='replate' AND TABLE_TYPE='BASE TABLE';" >> "%LOGFILE%" 2>&1

echo --- TABLE NAMES --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='replate' AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME;" >> "%LOGFILE%" 2>&1

echo --- VIEWS --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.VIEWS WHERE TABLE_SCHEMA='replate';" >> "%LOGFILE%" 2>&1

echo --- TRIGGERS --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT TRIGGER_NAME FROM INFORMATION_SCHEMA.TRIGGERS WHERE TRIGGER_SCHEMA='replate';" >> "%LOGFILE%" 2>&1

echo --- STORED PROCEDURES --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT ROUTINE_NAME FROM INFORMATION_SCHEMA.ROUTINES WHERE ROUTINE_SCHEMA='replate' AND ROUTINE_TYPE='PROCEDURE';" >> "%LOGFILE%" 2>&1

echo --- INDEXES --- >> "%LOGFILE%"
%MYSQL_EXE% -u root %DB% -e "SELECT TABLE_NAME, INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA='replate' AND INDEX_NAME NOT IN ('PRIMARY') GROUP BY TABLE_NAME, INDEX_NAME ORDER BY TABLE_NAME;" >> "%LOGFILE%" 2>&1

echo [OK] Verification complete — results in setup_log.txt
echo.

REM ============================================================
REM START SERVER
REM ============================================================
echo ============================================================
echo   All database steps passed. Starting RePlate dev server...
echo   Open: http://localhost:3000
echo   Health: http://localhost:3000/api/health
echo   Press Ctrl+C to stop.
echo ============================================================
echo.

npm run dev
goto :eof

:show_error
echo.
echo ============================================================
echo   Setup failed. Paste setup_log.txt contents to Kiro.
echo ============================================================
pause
exit /b 1
