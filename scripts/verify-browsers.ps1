#Requires -Version 7.2
param(
    [Parameter(Mandatory)][string]$Report,
    [string]$Override,
    [ValidateRange(1,3)][int]$Concurrency=1
)
$ErrorActionPreference='Stop'
if($Concurrency -gt 1 -and !$Override){throw 'Concurrent runs require an override removing fixed host ports.'}
$compose=@('compose','-f','docker-compose.yml')
if($Override){$compose+=@('-f',$Override)}
$compose+=@('--profile','e2e')
$results=[ordered]@{}
'chromium','firefox','webkit' | ForEach-Object -ThrottleLimit $Concurrency -Parallel {
    $ErrorActionPreference='Stop'
    $engine=$_
    $reportPath=$using:Report
    $argsForEngine=$using:compose
    $argsForEngine+=@('-p',('verify-'+[guid]::NewGuid().ToString('N')))
    $log=Join-Path $reportPath "$engine.log"
    $status=1
    try {
        docker @argsForEngine run --rm --build -T -e FULL_BROWSER_SUITE=1 -e "PLAYWRIGHT_HTML_OUTPUT_DIR=/app/playwright-report/$engine" playwright-e2e npx playwright test "--project=$engine" "--output=/app/test-results/$engine" *> $log
        $status=$LASTEXITCODE
    } finally {
        docker @argsForEngine down --volumes *> (Join-Path $reportPath "$engine-cleanup.log")
        if($LASTEXITCODE){$status=1}
    }
    [pscustomobject]@{Name=$engine;Status=$status}
} | ForEach-Object {
    $results[$_.Name]=$_.Status
    $results | ConvertTo-Json | Set-Content (Join-Path $Report 'browsers.json')
}
if($results.Count -ne 3 -or ($results.Values | Where-Object {$_ -ne 0} | Measure-Object).Count){throw 'Browser verification failed'}
