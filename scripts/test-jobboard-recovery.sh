#!/usr/bin/env bash
set -euo pipefail

cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
export MSYS_NO_PATHCONV=1
# Linux keeps real file ownership on mounted folders.
if [[ "$(uname -s)" == Linux ]]; then
  export APP_UID="${APP_UID:-$(id -u)}"
fi
export REHEARSAL_APP_KEY="base64:$(openssl rand -base64 32)"
work="$(mktemp -d)"
chmod 700 "$work"
source_name="jobboard-recovery-source-$$"
target_name="jobboard-recovery-target-$$"
source_port="${RECOVERY_SOURCE_PORT:-8112}"
target_port="${RECOVERY_TARGET_PORT:-8113}"

source_stack() { REHEARSAL_API_PORT="$source_port" docker compose -f docker-compose.staging-rehearsal.yml -p "$source_name" "$@"; }
target_stack() { REHEARSAL_API_PORT="$target_port" docker compose -f docker-compose.staging-rehearsal.yml -p "$target_name" "$@"; }
cleanup() {
  source_stack down --volumes >/dev/null || true
  target_stack down --volumes >/dev/null || true
  rm -f "$work/database.sql" "$work/private.tar" "$work/download.pdf"
  rmdir "$work"
}
trap cleanup EXIT

source_stack up -d --build --wait --wait-timeout 180 laravel-api
# The seed prints only to a captured variable. Both bearer tokens are disposable.
fixture="$(source_stack exec -T laravel-api php <<'PHP'
<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$application = App\Models\JobApplication::factory()->withResume()->create();
$bytes = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n";
$application->update(['resume_size' => strlen($bytes)]);
if (! Illuminate\Support\Facades\Storage::disk('local')->put($application->resume_path, $bytes)) {
    throw new RuntimeException('Could not store recovery fixture.');
}
$other = App\Models\User::factory()->create(['role' => 'jobseeker']);
printf("%d %s %s %s\n", $application->id, hash('sha256', $bytes),
    $application->jobListing->employer->createToken('restore-test')->plainTextToken,
    $other->createToken('restore-test')->plainTextToken);
PHP
)"
read -r application checksum employer_token outsider_token <<< "$fixture"
[[ "$application" =~ ^[0-9]+$ && "$checksum" =~ ^[a-f0-9]{64}$ && -n "$employer_token" && -n "$outsider_token" ]]

source_stack stop laravel-api
source_stack exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --no-tablespaces --single-transaction --set-gtid-purged=OFF -u "$MYSQL_USER" "$MYSQL_DATABASE"' > "$work/database.sql"
source_stack run --rm --no-deps -T laravel-api tar -cf - -C /var/www/html/storage/app private > "$work/private.tar"

target_stack up -d --build --wait --wait-timeout 180 laravel-api
target_stack stop laravel-api
target_stack exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"' < "$work/database.sql"
# Root restores the original owner and mode of every file.
target_stack run --rm --no-deps --user root -T laravel-api sh -ec 'mkdir -p storage/app && tar -xf - -C storage/app' < "$work/private.tar"
target_stack up -d --wait --wait-timeout 180 laravel-api

endpoint="http://127.0.0.1:$target_port/api/v1/job-applications/$application/resume"
curl --silent --show-error --fail -H "Authorization: Bearer $employer_token" "$endpoint" > "$work/download.pdf"
read -r actual _ < <(sha256sum "$work/download.pdf")
[[ "$actual" == "$checksum" ]]
response="$(curl --silent --show-error -w '%{http_code}' -H 'Accept: application/json' -H "Authorization: Bearer $outsider_token" "$endpoint")"
[[ "${response: -3}" == 403 ]]
echo "Recovery verified: restored PDF matches its checksum, and an unrelated account receives HTTP 403."
