#Requires -Version 7.2
[CmdletBinding()]
param(
    [ValidateSet('mysql','pgsql')][string]$Engine='mysql',
    [ValidateSet(100000,1000000)][int]$Size=100000,
    [ValidateRange(3,100)][int]$Runs=30,
    [switch]$Analyze,
    [string]$Override
)
$ErrorActionPreference='Stop'
$project='inbox'+[guid]::NewGuid().ToString('N').Substring(0,12)
$runner="$project-php"
$compose=@('compose','-p',$project,'-f','compose.benchmark.yml')
$database='bench-mysql'
if($Engine -eq 'pgsql'){
    $compose+=@('-f','compose.benchmark.pgsql.yml')
    $database='bench-postgres'
}
if($Override){$compose+=@('-f',$Override)}
function Invoke-BenchDocker {
    & docker @args
    if($LASTEXITCODE){throw 'Benchmark Docker operation failed.'}
}
function Invoke-BenchPHP([string]$File,[string]$Marker,[string[]]$Extra=@()){
    $output=Invoke-BenchDocker exec @Extra $runner php "tests/Benchmarks/$File.php"
    $output
    if(!($output -match $Marker)){throw "Incomplete benchmark $File"}
}
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $report=New-Item -ItemType Directory -Path "output/batch-k/$project" -Force
    Invoke-BenchDocker @compose up -d --wait $database bench-redis
    Invoke-BenchDocker @compose run -d --rm --no-deps --use-aliases --name $runner -e "BENCH_SIZE=$Size" -e "BENCH_RUNS=$Runs" benchmark sleep infinity
    for($i=0;$i -lt 60;$i++){
        if((Invoke-BenchDocker exec $runner cat /proc/1/comm) -eq 'sleep'){break}
        Start-Sleep 1
    }
    Invoke-BenchDocker exec $runner test -f vendor/autoload.php
    $timer=[Diagnostics.Stopwatch]::StartNew()
    Invoke-BenchPHP Scale 'seeded small 1000' @('-e','BENCH_SEED=1','-e','BENCH_SEED_ONLY=1')
    "seed seconds $($timer.Elapsed.TotalSeconds)" | Tee-Object "$report/resources.log"
    $server=Invoke-BenchDocker @compose ps -q $database
    if($Engine -eq 'pgsql'){
        Get-Content -Raw backend/database/invitation-versions.pgsql.sql | docker exec -i $server psql -U bench -d ranking_bench -v ON_ERROR_STOP=1
    }else{
        Get-Content -Raw backend/database/invitation-versions.sql | docker exec -i $server sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot ranking_bench'
    }
    if($LASTEXITCODE){throw 'Could not install benchmark triggers'}
    $cache=@('-e','INVITATION_STATISTICS=true')
    $flags=$cache + @('-e',"BENCH_ANALYZE=$([int]$Analyze.IsPresent)")
    Invoke-BenchPHP Scale '1000 filtered n=' $flags | Tee-Object "$report/scale.log"
    Invoke-BenchPHP InvitationChanges 'Version and expiry checks passed' $cache | Tee-Object "$report/changes.log"
    Invoke-BenchDocker exec -d @cache -e PHP_CLI_SERVER_WORKERS=4 $runner php -S 0.0.0.0:8080 -t public public/index.php
    Start-Sleep 1
    $previous=$env:BENCH_TOKEN
    try {
        $env:BENCH_TOKEN=Invoke-BenchDocker exec $runner php tests/Benchmarks/HttpToken.php issue
        if($env:BENCH_TOKEN -notmatch '^\d+\|'){throw 'Missing disposable token'}
        Invoke-BenchDocker run --rm --network "$($project)_default" -v "$($PWD.Path)/backend/tests/Benchmarks:/bench:ro" -e BENCH_TOKEN -e "BENCH_SIZE=$Size" grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e run --quiet /bench/inbox.js | Tee-Object "$report/http.log"
    } finally {
        $env:BENCH_TOKEN=$previous
        Invoke-BenchDocker exec $runner php tests/Benchmarks/HttpToken.php
    }
    Invoke-BenchDocker stats --no-stream --format '{{.Name}} {{.MemUsage}}' $server | Tee-Object -Append "$report/resources.log"
    $path=if($Engine -eq 'pgsql'){'/var/lib/postgresql/data'}else{'/var/lib/mysql'}
    Invoke-BenchDocker exec $server df -k $path | Tee-Object -Append "$report/resources.log"
    Write-Host "Evidence in $report"
} finally {
    try {
        $owned=docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' $runner 2>$null
        if($owned -eq $project){docker rm -f $runner | Out-Null}
        Invoke-BenchDocker @compose down --volumes --remove-orphans
    } finally { Pop-Location }
}
