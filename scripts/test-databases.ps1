#Requires -Version 7.2
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$project = 'dbcheck' + [guid]::NewGuid().ToString('N')
$compose = @('compose','-p',$project,'-f','docker-compose.yml','-f','compose.database-tests.yml','--profile','test')
function Invoke-DatabaseDocker {
    & docker @compose @args
    if ($LASTEXITCODE) { throw 'Database check failed' }
}
Push-Location (Join-Path $PSScriptRoot '..')
try {
    Invoke-DatabaseDocker build backend-test
    Invoke-DatabaseDocker up -d --wait test-mysql test-postgres
    foreach ($target in @('mysql:test-mysql:3306','pgsql:test-postgres:5432')) {
        $engine,$server,$port = $target.Split(':')
        Write-Host "Testing $engine"
        Invoke-DatabaseDocker run --rm --no-deps -T -e "DB_CONNECTION=$engine" -e "DB_HOST=$server" -e "DB_PORT=$port" backend-test sh tests/database-check.sh
    }
} finally {
    try { Invoke-DatabaseDocker down --volumes --rmi local } finally { Pop-Location }
}
