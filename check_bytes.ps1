$file = [System.IO.File]::ReadAllBytes("src\App.tsx")
$bytes = $file[14400..14450]
Write-Host $bytes