# MaritimeX 4D PowerShell Test Runner
$env:PYTHONPATH = $PSScriptRoot
Write-Host "Running MaritimeX 4D Test Suite using Python 3.13..." -ForegroundColor Cyan
& "C:\Users\TRISHA.R\AppData\Local\Programs\Python\Python313\python.exe" -m pytest @args
