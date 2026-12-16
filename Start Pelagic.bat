@echo off
setlocal
py -3 -c "import sys; assert sys.version_info >= (3,9)" >nul 2>&1
if not errorlevel 1 goto use_py
python -c "import sys; assert sys.version_info >= (3,9)" >nul 2>&1
if not errorlevel 1 goto use_python
echo Pelagic needs Python 3.9 or later. See README.txt for details.
pause
exit /b 1
:use_py
py -3 "%~dp0Start Pelagic.py"
goto finish
:use_python
python "%~dp0Start Pelagic.py"
:finish
if errorlevel 1 pause
