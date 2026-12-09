$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$registry=Join-Path $projectRoot '.local-runtime\processes.json'
if(-not (Test-Path -LiteralPath $registry)) {Write-Host 'No script-owned processes are recorded.';exit}
. (Join-Path $PSScriptRoot 'ProcessRegistry.ps1')
$remaining=@()
foreach($entry in @(Read-ProcessRegistry $registry)) {
 $process=Get-Process -Id $entry.Id -ErrorAction SilentlyContinue
 if(-not $process) {continue}
 if($process.StartTime.ToUniversalTime().ToString('o') -ne $entry.Started) {Write-Warning "PID $($entry.Id) was reused; leaving it untouched.";continue}
 & taskkill.exe /PID $entry.Id /T /F | Out-Null
 if($LASTEXITCODE -ne 0) {$remaining+=$entry;Write-Warning "Could not stop $($entry.Name)."} else {Write-Host "Stopped $($entry.Name) and its child processes."}
}
Write-ProcessRegistry $registry $remaining
