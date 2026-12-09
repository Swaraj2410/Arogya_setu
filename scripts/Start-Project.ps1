param([switch]$WithAI)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$runtime=Join-Path $projectRoot '.local-runtime'
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
$registry=Join-Path $runtime 'processes.json'
. (Join-Path $PSScriptRoot 'ProcessRegistry.ps1')
$owned=@(Read-ProcessRegistry $registry)
if(-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {throw 'Install Node.js and npm, then retry.'}
if(-not $env:JAVA_HOME -and (Test-Path -LiteralPath 'C:\Program Files\Java\jdk-21')) {$env:JAVA_HOME='C:\Program Files\Java\jdk-21'}
if(-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {throw 'Set JAVA_HOME to your Java 17+ installation.'}
if(-not (Test-Path -LiteralPath (Join-Path $projectRoot 'apache-maven-3.9.11\bin\mvn.cmd'))) {throw 'Bundled Maven is missing.'}
if(-not (Test-Path -LiteralPath (Join-Path $projectRoot 'backend-springboot\src\main\resources\application-local.properties'))) {throw 'Create application-local.properties from the example and configure your database credentials.'}
if(-not (Test-Path -LiteralPath (Join-Path $projectRoot 'frontend\node_modules'))) {throw 'Run npm ci from the frontend directory first.'}
$services=@(@{Name='backend';Port=5001;Url='http://127.0.0.1:5001/health'},@{Name='frontend';Port=5173;Url='http://127.0.0.1:5173'})
if($WithAI) {
 if(-not (Test-Path -LiteralPath (Join-Path $projectRoot 'ai-service\.venv-win\Scripts\python.exe'))) {throw 'Create ai-service/.venv-win and install requirements.txt first.'}
 $services+=@{Name='ai';Port=8000;Url='http://127.0.0.1:8000/health'}
}
foreach($service in $services) {
 $healthy=$false
 try {$response=Invoke-WebRequest -UseBasicParsing -Uri $service.Url -TimeoutSec 3; $healthy=$response.StatusCode -eq 200; if($service.Name -ne 'frontend') {$healthy=$healthy -and (($response.Content|ConvertFrom-Json).status -eq 'ok')}} catch {}
 if($healthy) {Write-Host "$($service.Name) is already responding at $($service.Url); only processes previously started and tracked by this script are eligible for shutdown.";continue}
 $tcp=New-Object Net.Sockets.TcpClient
 try {$tcp.Connect('127.0.0.1',$service.Port);$occupied=$true}catch{$occupied=$false}finally{$tcp.Dispose()}
 if($occupied) {throw "Port $($service.Port) is occupied but the expected health check failed. Stop or reconfigure that service first."}
 $runner=Join-Path $PSScriptRoot 'Run-Service.ps1'
 $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$runner+'" -Service '+$service.Name
 $process=Start-Process powershell.exe -ArgumentList $arguments -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime ($service.Name+'.log')) -RedirectStandardError (Join-Path $runtime ($service.Name+'.error.log')) -PassThru
 $owned+=[pscustomobject]@{Name=$service.Name;Id=$process.Id;Started=$process.StartTime.ToUniversalTime().ToString('o')}
 Write-ProcessRegistry $registry $owned
 $ready=$false
 for($attempt=0;$attempt -lt 60;$attempt++) {
  Start-Sleep -Seconds 2
  if($process.HasExited) {break}
  try {$response=Invoke-WebRequest -UseBasicParsing -Uri $service.Url -TimeoutSec 2;if($response.StatusCode -eq 200) {if($service.Name -eq 'frontend' -or (($response.Content|ConvertFrom-Json).status -eq 'ok')) {$ready=$true;break}}}catch{}
 }
 if(-not $ready) {throw "$($service.Name) did not become ready. Check .local-runtime/$($service.Name).log and .error.log. For MySQL access errors, configure the password in the ignored local properties file. Already started services remain tracked; use Stop-Project.ps1."}
 Write-Host "$($service.Name) ready."
}
Write-Host 'Open http://127.0.0.1:5173 . Services run in the background. Stop with .\scripts\Stop-Project.ps1'
