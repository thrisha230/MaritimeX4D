@echo off
title MaritimeX 4D Test Runner
echo ====================================================
echo   Running MaritimeX 4D Test Suite (Python 3.13)
echo ====================================================

set "PYTHONPATH=%~dp0"
"C:\Users\TRISHA.R\AppData\Local\Programs\Python\Python313\python.exe" -m pytest %*

pause
