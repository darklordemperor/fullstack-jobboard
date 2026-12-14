#Requires -Version 7.2
[CmdletBinding()]
param(
    [string] $ProjectKey = 'dashboard-api',
    [string] $EvidenceDirectory,
    [string] $BatchBase,
    [string] $ScannerImage = 'sonarsource/sonar-scanner-cli:latest'
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string] $Command, [string[]] $Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Command exited with code $LASTEXITCODE."
    }
}

if (-not $env:SONAR_HOST_URL -or -not $env:SONAR_TOKEN) {
    throw 'Set SONAR_HOST_URL and SONAR_TOKEN before starting the scan.'
}

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$snapshot = [System.IO.Path]::GetTempFileName()
Push-Location $repo
try {
    $commit = Invoke-Checked git @('rev-parse', 'HEAD')
    if (Invoke-Checked git @('status', '--porcelain')) {
        throw 'Use a clean checkout so both coverage reports describe the recorded Git revision.'
    }

    $shortCommit = $commit.Substring(0, 12)
    $timestamp = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')
    $reportPath = "output/sonar/$shortCommit-$timestamp"
    $report = (New-Item -ItemType Directory -Path $reportPath -Force).FullName
    Set-Content -LiteralPath (Join-Path $report 'revision.txt') -Value $commit
    Invoke-Checked git @('-c', 'core.autocrlf=false', 'archive', '--format=tar', "--output=$snapshot", $commit)
    $coverageImage = 'jobboard-php-coverage'
    $coverageMounts = @('--volume', "${snapshot}:/snapshot.tar:ro", '--volume', "${report}:/quality", '--workdir', '/workspace')

    Invoke-Checked docker @('build', '--build-arg', 'ENABLE_PCOV=1', '--tag', $coverageImage, 'backend')
    Invoke-Checked docker (@('run', '--rm', '-e', 'BENCHMARK_RECOMMENDATIONS=1', '--env-file', 'backend/.env.testing') + $coverageMounts + @(
        $coverageImage, 'sh', '-ec', 'tar -xf /snapshot.tar && cd backend &&
            composer install --no-interaction --prefer-dist --no-progress &&
            php -d pcov.directory=/workspace/backend/app vendor/bin/pest --compact --coverage-clover /quality/backend-clover.raw.xml'))

    $clover = Get-Content -Raw -LiteralPath (Join-Path $report 'backend-clover.raw.xml')
    if (-not $clover.Contains('/workspace/backend/app/')) {
        throw 'PHP coverage is missing application source paths.'
    }
    $clover.Replace('/workspace/backend/app/', '/usr/src/backend/app/') |
        Set-Content -NoNewline -LiteralPath (Join-Path $report 'backend-clover.xml')

    Invoke-Checked docker (@('run', '--rm') + $coverageMounts + @(
        'node:20.20.2-alpine', 'sh', '-ec', 'tar -xf /snapshot.tar && cd frontend &&
            npm ci && npm run test:coverage &&
            cp coverage/lcov.info /quality/frontend-lcov.raw.info &&
            cp coverage/coverage-summary.json /quality/'))
    $lcov = Get-Content -LiteralPath (Join-Path $report 'frontend-lcov.raw.info')
    $mappedLcov = foreach ($line in $lcov) {
        if (-not $line.StartsWith('SF:')) {
            $line
            continue
        }
        $source = 'frontend/' + $line.Substring(3).Replace('\', '/')
        if (-not $source.StartsWith('frontend/src/') -or -not (Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "Unknown frontend coverage source $source."
        }
        "SF:$source"
    }
    $mappedLcov | Set-Content -LiteralPath (Join-Path $report 'frontend-lcov.info')
    if ((Invoke-Checked git @('rev-parse', 'HEAD')) -ne $commit -or (Invoke-Checked git @('status', '--porcelain'))) {
        throw 'The checkout changed during coverage collection.'
    }

    $version=if($BatchBase){"batch-$BatchBase"}else{$commit}
    $scanner = @('run', '--rm', '--user', '0:0', '--volume', "${repo}:/usr/src", '--workdir', '/usr/src',
        '--env', 'SONAR_HOST_URL', '--env', 'SONAR_TOKEN', $ScannerImage,
        "-Dsonar.projectKey=$ProjectKey", "-Dsonar.projectVersion=$version", "-Dsonar.scm.revision=$commit", '-Dsonar.sourceEncoding=UTF-8',
        '-Dsonar.sources=backend/app,frontend/src', '-Dsonar.tests=backend/tests,frontend/src,frontend/tests,frontend/e2e',
        '-Dsonar.test.inclusions=backend/tests/**/*.php,frontend/tests/**/*,frontend/e2e/**/*.spec.ts,frontend/src/**/*.test.ts,frontend/src/**/*.test.tsx',
        '-Dsonar.exclusions=frontend/src/**/generated/**,frontend/src/**/*.d.ts',
        "-Dsonar.php.coverage.reportPaths=$reportPath/backend-clover.xml",
        "-Dsonar.javascript.lcov.reportPaths=$reportPath/frontend-lcov.info",
        "-Dsonar.working.directory=$reportPath/scanner-work", '-Dsonar.qualitygate.wait=true')

    & docker @scanner 2>&1 | Tee-Object -FilePath (Join-Path $report 'scanner.log')
    $scannerExit=$LASTEXITCODE
    if($EvidenceDirectory) {
        foreach($name in 'coverage-summary.json','backend-clover.xml','scanner.log'){
            Copy-Item -LiteralPath (Join-Path $report $name) -Destination $EvidenceDirectory
        }
        $encoded=[uri]::EscapeDataString($ProjectKey)
        $headers=@{Authorization="Bearer $env:SONAR_TOKEN"}
        $measures='coverage,bugs,vulnerabilities,security_rating,reliability_rating,sqale_rating,duplicated_lines_density'
        Invoke-RestMethod "$env:SONAR_HOST_URL/api/measures/component?component=$encoded&metricKeys=$measures" -Headers $headers -OutFile (Join-Path $EvidenceDirectory 'metrics.json')
        Invoke-RestMethod "$env:SONAR_HOST_URL/api/qualitygates/project_status?projectKey=$encoded" -Headers $headers -OutFile (Join-Path $EvidenceDirectory 'gate.json')
    }
    if ($scannerExit -ne 0) {
        throw "SonarQube scan or quality gate failed. See $reportPath/scanner.log."
    }
} finally {
    Pop-Location
    Remove-Item -LiteralPath $snapshot
}
