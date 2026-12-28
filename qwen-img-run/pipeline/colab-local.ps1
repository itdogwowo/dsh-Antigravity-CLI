$homeLocal = Join-Path (Split-Path -Parent $PSScriptRoot) '.colab-home'
$env:USERPROFILE = $homeLocal
$env:HOME = $homeLocal
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'
$colab = "$env:APPDATA\Python\Python314\Scripts\colab.exe"
& $colab @args
exit $LASTEXITCODE
