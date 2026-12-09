#Requires -Version 7.2
[CmdletBinding()]
param(
    [string] $ProjectKey = 'dashboard-api',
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
    $composeProject = "jobboard-sonar-$shortCommit"
    $compose = @('compose', '--project-name', $composeProject, '--profile', 'test')

    Invoke-Checked docker ($compose + @('build', '--build-arg', 'ENABLE_PCOV=1', 'backend-test'))
    Invoke-Checked docker ($compose + @('run', '--rm', '--no-deps', 'backend-test',
        'composer', 'install', '--no-interaction', '--prefer-dist', '--no-progress'))
    Invoke-Checked docker ($compose + @('run', '--rm', '--no-deps', '--volume', "${report}:/quality", 'backend-test',
        'php', '-d', 'pcov.directory=/var/www/html/app', 'vendor/bin/pest', '--compact',
        '--coverage-clover', '/quality/backend-clover.raw.xml'))

    $clover = Get-Content -Raw -LiteralPath (Join-Path $report 'backend-clover.raw.xml')
    if (-not $clover.Contains('/var/www/html/app/')) {
        throw 'PHP coverage is missing application source paths.'
    }
    $clover.Replace('/var/www/html/app/', '/usr/src/backend/app/') |
        Set-Content -NoNewline -LiteralPath (Join-Path $report 'backend-clover.xml')

    $npm = if ($IsWindows) { 'npm.cmd' } else { 'npm' }
    Invoke-Checked $npm @('--prefix', 'frontend', 'ci')
    Invoke-Checked $npm @('--prefix', 'frontend', 'run', 'test:coverage')
    $lcov = Get-Content -LiteralPath 'frontend/coverage/lcov.info'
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
    Copy-Item -LiteralPath 'frontend/coverage/coverage-summary.json' -Destination $report

    $scanner = @('run', '--rm', '--user', '0:0', '--volume', "${repo}:/usr/src", '--workdir', '/usr/src',
        '--env', 'SONAR_HOST_URL', '--env', 'SONAR_TOKEN', $ScannerImage,
        "-Dsonar.projectKey=$ProjectKey", "-Dsonar.projectVersion=$commit", '-Dsonar.sourceEncoding=UTF-8',
        '-Dsonar.sources=backend/app,frontend/src', '-Dsonar.tests=backend/tests,frontend/src,frontend/tests,frontend/e2e',
        '-Dsonar.test.inclusions=backend/tests/**/*.php,frontend/tests/**/*,frontend/e2e/**/*.spec.ts,frontend/src/**/*.test.ts,frontend/src/**/*.test.tsx',
        '-Dsonar.exclusions=frontend/src/**/generated/**,frontend/src/**/*.d.ts',
        "-Dsonar.php.coverage.reportPaths=$reportPath/backend-clover.xml",
        "-Dsonar.javascript.lcov.reportPaths=$reportPath/frontend-lcov.info",
        "-Dsonar.working.directory=$reportPath/scanner-work", '-Dsonar.qualitygate.wait=true')

    & docker @scanner 2>&1 | Tee-Object -FilePath (Join-Path $report 'scanner.log')
    if ($LASTEXITCODE -ne 0) {
        throw "SonarQube scan or quality gate failed. See $reportPath/scanner.log."
    }
} finally {
    Pop-Location
}
