#Requires -Version 7.2
# Local fixtures exercise the release rules without contacting a scanner or a browser.
$ErrorActionPreference='Stop'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('jobboard-report-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null

function Write-Fixture([string]$Name,$Value) {
    $Value | ConvertTo-Json -Depth 12 | Set-Content (Join-Path $dir $Name)
}

function Assert-Decision([string]$ExpectedFailure) {
    $failed=$false
    try { & "$PSScriptRoot/release-report.ps1" -Report $dir }
    catch {
        if(!$_.Exception.Message.StartsWith('Release checks failed:')){throw}
        $failed=$true
    }
    $actual=Get-Content -Raw (Join-Path $dir 'readiness.json') | ConvertFrom-Json
    if($failed -ne [bool]$ExpectedFailure -or $actual.localChecksPassed -eq $failed -or
        ($actual.failed -join ',') -ne $ExpectedFailure){
        throw "Incorrect release decision for '$ExpectedFailure'"
    }
}

try {
    Write-Fixture 'checks.json' @{revision='test';baseline='parent';migrations=$true;openapi=$true;lint=$true;typecheck=$true;build=$true;tests=$true;browsers=$true}
    Write-Fixture 'coverage-summary.json' @{total=@{lines=@{pct=94};branches=@{pct=90}}}
    Write-Fixture 'browsers.json' @{chromium=0;firefox=0;webkit=0}
    '<coverage><project><metrics statements="1000" coveredstatements="965"/></project></coverage>' |
        Set-Content (Join-Path $dir 'backend-clover.xml')
    $metrics=@{alert_status='OK';coverage=94;bugs=0;vulnerabilities=0;duplicated_lines_density=1.3;security_rating=1;reliability_rating=1;sqale_rating=1}
    $measures=@($metrics.Keys | ForEach-Object {@{metric=$_;value=$metrics[$_]}})
    Write-Fixture 'metrics.json' @{component=@{measures=$measures}}
    Write-Fixture 'gate.json' @{projectStatus=@{status='OK';conditions=@(@{status='OK';metricKey='new_violations';actualValue='0'})}}
    Assert-Decision ''
    Write-Fixture 'gate.json' @{projectStatus=@{status='OK';conditions=@(@{status='OK';metricKey='new_violations';actualValue='1'})}}
    Assert-Decision 'sonarGate'
    Write-Fixture 'gate.json' @{projectStatus=@{status='OK';conditions=@(@{status='OK';metricKey='new_violations';actualValue='0'})}}
    Write-Fixture 'coverage-summary.json' @{total=@{lines=@{pct=93.99};branches=@{pct=90}}}
    Assert-Decision 'frontendLines'
    '<coverage><project><metrics statements="1000" coveredstatements="964"/></project></coverage>' |
        Set-Content (Join-Path $dir 'backend-clover.xml')
    ($measures | Where-Object metric -eq 'coverage').value=93.9
    Write-Fixture 'metrics.json' @{component=@{measures=$measures}}
    Assert-Decision 'phpStatements,frontendLines,sonarCoverage'
    '<coverage><project><metrics statements="1000" coveredstatements="965"/></project></coverage>' |
        Set-Content (Join-Path $dir 'backend-clover.xml')
    ($measures | Where-Object metric -eq 'coverage').value=94
    Write-Fixture 'metrics.json' @{component=@{measures=$measures}}
    Write-Fixture 'coverage-summary.json' @{total=@{lines=@{pct=94};branches=@{pct=89.99}}}
    Assert-Decision 'frontendBranches'
    Write-Fixture 'browsers.json' @{chromium=0;firefox=0}
    Assert-Decision 'webkit,frontendBranches'
    Write-Fixture 'gate.json' @{projectStatus=@{status='OK';conditions=@()}}
    Assert-Decision 'webkit,frontendBranches,sonarGate'
    Remove-Item -LiteralPath (Join-Path $dir 'metrics.json')
    Assert-Decision 'metrics.json'
    Write-Host 'Eight release report cases passed.'
} finally {
    foreach($file in 'checks.json','coverage-summary.json','browsers.json','backend-clover.xml','metrics.json','gate.json','readiness.json'){
        Remove-Item -LiteralPath (Join-Path $dir $file) -ErrorAction SilentlyContinue
    }
    [IO.Directory]::Delete($dir)
}
