#Requires -Version 7.2
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Baseline,
    [string]$ProjectKey='dashboard-api',
    [string]$BrowserOverride,
    [string]$VendorArchive,
    [ValidateRange(1,3)][int]$Concurrency=1
)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if(!$env:SONAR_TOKEN -or !$env:SONAR_HOST_URL){throw 'Set SONAR_TOKEN and SONAR_HOST_URL first.'}
    $revision=git rev-parse HEAD
    $base=git rev-parse --verify --end-of-options "$Baseline^{commit}"
    if($LASTEXITCODE -or !$base -or $base -eq $revision){throw 'Supply the pre-batch commit.'}
    git merge-base --is-ancestor $base HEAD
    if($LASTEXITCODE -or (git status --porcelain)){throw 'Use a clean checkout with an ancestor baseline.'}
    $report=(New-Item -ItemType Directory -Path ("output/release/"+$revision.Substring(0,12)+"-"+(Get-Date -Format yyyyMMdd-HHmmss))).FullName
    $checks=[ordered]@{revision=$revision;baseline=$base}
    Write-Host "Writing release evidence to $report"
    function Measure-Check([string]$Name,[scriptblock]$Run) {
        try {
            & $Run *> (Join-Path $report "$Name.log")
            $checks[$Name]=($LASTEXITCODE -eq 0)
        } catch {
            $checks[$Name]=$false
            $_.Exception.Message | Add-Content (Join-Path $report "$Name.log")
        }
        $checks | ConvertTo-Json | Set-Content (Join-Path $report 'checks.json')
    }
    $encoded=[uri]::EscapeDataString($ProjectKey)
    $headers=@{Authorization="Bearer $env:SONAR_TOKEN"}
    $history=Invoke-RestMethod "$env:SONAR_HOST_URL/api/project_analyses/search?project=$encoded&ps=1" -Headers $headers
    $previous=$history.analyses | Select-Object -First 1
    if(!$previous -or ($previous.revision -ne $base -and $previous.projectVersion -ne $base -and $previous.projectVersion -ne "batch-$base")){
        throw 'Analyze the baseline first with sonar-quality.ps1 on the same project.'
    }
    $definition=Invoke-RestMethod "$env:SONAR_HOST_URL/api/new_code_periods/show?project=$encoded" -Headers $headers
    if($definition.type -ne 'PREVIOUS_VERSION'){throw 'This check needs a previous-version baseline.'}
    $count=@(git diff --diff-filter=A --name-only $base HEAD -- backend/database/migrations).Count
    Measure-Check migrations {
        $rollback=if($count){"php artisan migrate:rollback --step=$count --force && php artisan migrate --force"}else{"php artisan migrate:status"}
        docker compose --profile test run --rm --no-deps -T -e APP_CONFIG_CACHE=/tmp/release-config.php -e DB_URL= -e DB_CONNECTION=sqlite -e DB_DATABASE=/tmp/release.sqlite backend-test sh -ec "touch /tmp/release.sqlite && php artisan migrate --force && $rollback"
    }
    Push-Location frontend
    try {
        Measure-Check openapi {
            npx --no-install openapi-typescript ../backend/resources/openapi.json -o "$report/generated.ts"
            if($LASTEXITCODE){throw 'Generation failed'}
            git diff --no-index --ignore-cr-at-eol --exit-code src/infrastructure/http/generated/openapi.ts "$report/generated.ts"
        }
        foreach($task in 'lint','typecheck','build'){Measure-Check $task { npm run $task }}
    } finally {Pop-Location}
    Measure-Check tests { & "$PSScriptRoot/sonar-quality.ps1" -ProjectKey $ProjectKey -EvidenceDirectory $report -BatchBase $base -VendorArchive $VendorArchive }
    Measure-Check browsers { & "$PSScriptRoot/verify-browsers.ps1" -Report $report -Override $BrowserOverride -Concurrency $Concurrency }
    if((git rev-parse HEAD) -ne $revision -or (git status --porcelain)){throw 'Checkout changed during verification.'}
    & "$PSScriptRoot/release-report.ps1" -Report $report
} finally {Pop-Location}
