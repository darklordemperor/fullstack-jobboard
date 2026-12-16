#Requires -Version 7.2
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Report)

$ErrorActionPreference='Stop'
function Read-Result([string]$Name) {
    Get-Content -Raw -LiteralPath (Join-Path $Report $Name) | ConvertFrom-Json
}

$checks=Read-Result 'checks.json'
$inputs='coverage-summary.json','browsers.json','backend-clover.xml','metrics.json','gate.json'
$missing=@($inputs | Where-Object {!(Test-Path -LiteralPath (Join-Path $Report $_) -PathType Leaf)})
if($missing.Count){
    @{revision=$checks.revision;baseline=$checks.baseline;localChecksPassed=$false;failed=$missing;checks=$checks} |
        ConvertTo-Json -Depth 6 | Set-Content (Join-Path $Report 'readiness.json')
    throw "Release checks failed: missing evidence $($missing -join ', ')"
}
$web=(Read-Result 'coverage-summary.json').total
$engines=Read-Result 'browsers.json'
[xml]$clover=Get-Content -Raw -LiteralPath (Join-Path $Report 'backend-clover.xml')
$php=$clover.coverage.project.metrics
$coverage=100*[double]$php.coveredstatements/[double]$php.statements
$metrics=@{}
foreach($item in (Read-Result 'metrics.json').component.measures){
    if($item.metric -eq 'alert_status'){continue}
    $metrics[$item.metric]=[double]::Parse([string]$item.value,[cultureinfo]::InvariantCulture)
}
$gate=(Read-Result 'gate.json').projectStatus
$violations=@($gate.conditions | Where-Object metricKey -eq 'new_violations')
$requirements=[ordered]@{
    browserRun=$checks.browsers
    migrations=$checks.migrations
    openapi=$checks.openapi
    lint=$checks.lint
    typecheck=$checks.typecheck
    build=$checks.build
    tests=$checks.tests
    chromium=($null -ne $engines.chromium -and $engines.chromium -eq 0)
    firefox=($null -ne $engines.firefox -and $engines.firefox -eq 0)
    webkit=($null -ne $engines.webkit -and $engines.webkit -eq 0)
    phpStatements=($coverage -ge 96.5)
    frontendLines=($web.lines.pct -ge 94)
    frontendBranches=($web.branches.pct -ge 90)
    sonarGate=($gate.status -eq 'OK' -and $violations.Count -eq 1 -and $violations[0].actualValue -ceq '0')
    sonarCoverage=($metrics.coverage -ge 94)
    duplication=($metrics.ContainsKey('duplicated_lines_density') -and $metrics.duplicated_lines_density -le 1.3)
    bugs=($metrics.ContainsKey('bugs') -and $metrics.bugs -eq 0)
    vulnerabilities=($metrics.ContainsKey('vulnerabilities') -and $metrics.vulnerabilities -eq 0)
    ratings=($metrics.security_rating -eq 1 -and $metrics.reliability_rating -eq 1 -and $metrics.sqale_rating -eq 1)
}
$failed=@($requirements.Keys | Where-Object { $requirements[$_] -ne $true })
$result=[ordered]@{
    revision=$checks.revision
    baseline=$checks.baseline
    localChecksPassed=($failed.Count -eq 0)
    failed=$failed
    checks=$requirements
    phpStatements=[math]::Round($coverage,2)
    frontend=$web
    sonar=$metrics
    gate=$gate
    remaining=@('Hosted CI on this revision','Staging release journey')
}
$result | ConvertTo-Json -Depth 12 | Set-Content (Join-Path $Report 'readiness.json')
if($failed.Count){throw "Release checks failed: $($failed -join ', ')"}
