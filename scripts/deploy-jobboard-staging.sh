#!/usr/bin/env bash
set -euo pipefail

cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
: "${STAGING_SETTINGS_FILE:?Set the staging settings file on the runner.}"
: "${STAGING_STATE_DIR:?Set a persistent directory for staging release manifests.}"
: "${STAGING_URL:?Set the staging frontend URL.}"
: "${STAGING_CANDIDATE_EMAIL:?Set the synthetic staging candidate.}"
: "${STAGING_CANDIDATE_PASSWORD:?Set the synthetic staging candidate password.}"
export STAGING_SETTINGS_FILE STAGING_CANDIDATE_EMAIL STAGING_CANDIDATE_PASSWORD
[[ -r "$STAGING_SETTINGS_FILE" ]]
[[ -d "$STAGING_STATE_DIR" ]]
umask 077
# A copy that stays in place when the runner replaces its checkout.
export STAGING_BACKUP_SCRIPT="$STAGING_STATE_DIR/backup.sh"
current="$STAGING_STATE_DIR/current"
previous="$STAGING_STATE_DIR/previous"

immutable() {
  [[ "$1" =~ ^[a-z0-9][a-z0-9._:/-]*@sha256:[a-f0-9]{64}$ ]]
}

compose() {
  docker compose -f docker-compose.staging-release.yml -p "${STAGING_PROJECT:-jobboard-staging}" "$@"
}

activate() {
  immutable "$1" && immutable "$2" || return 1
  export STAGING_BACKEND_IMAGE="$1" STAGING_FRONTEND_IMAGE="$2"
  # A backup problem shows on its own container and must not undo a good release.
  compose pull && compose config --services | grep -vx backup | xargs docker compose -f docker-compose.staging-release.yml -p "${STAGING_PROJECT:-jobboard-staging}" up -d --wait --wait-timeout 420
}

start_backups() {
  local recreate=()
  if ! cmp -s scripts/backup.sh "$STAGING_STATE_DIR/backup.sh"; then
    recreate=(--force-recreate)
    cp scripts/backup.sh "$STAGING_STATE_DIR/backup.sh.tmp"
    mv -f "$STAGING_STATE_DIR/backup.sh.tmp" "$STAGING_STATE_DIR/backup.sh"
  fi
  compose up -d --no-deps "${recreate[@]}" backup || echo "Warning: automatic backups did not start." >&2
}

# Only creates the account when it is missing. An older image may lack this command.
ensure_candidate() {
  [[ "$rolling_back" == 1 ]] ||
    compose exec -T -e STAGING_CANDIDATE_EMAIL -e STAGING_CANDIDATE_PASSWORD laravel-api php artisan staging:ensure-candidate --no-interaction
}

verify() {
  curl -fsS "$STAGING_URL/api/v1/job-listings?perPage=1" |
    node -e 'const response = JSON.parse(require("node:fs").readFileSync(0, "utf8")); if (response.success !== true || !Array.isArray(response.data?.items)) process.exit(1)' &&
    compose exec -T laravel-api php artisan staging:verify-background --no-interaction &&
    (cd frontend && PLAYWRIGHT_STAGING_RELEASE=1 PLAYWRIGHT_BASE_URL="$STAGING_URL" node_modules/.bin/playwright test staging-release.spec.ts --project=chromium)
}

next_backend="${1:-}"
next_frontend="${2:-}"
rolling_back=0
if [[ "$next_backend" == "--rollback" ]]; then
  [[ -r "$previous" ]]
  read -r next_backend next_frontend < "$previous"
  rolling_back=1
fi
if ! immutable "$next_backend" || ! immutable "$next_frontend"; then
  echo "Give the backend and frontend images as name@sha256:digest, or --rollback." >&2
  exit 1
fi

if activate "$next_backend" "$next_frontend" && ensure_candidate && verify; then
  if [[ -f "$current" ]]; then
    cp "$current" "$previous.tmp"
    mv -f "$previous.tmp" "$previous"
  fi
  printf '%s %s\n' "$next_backend" "$next_frontend" > "$current.tmp"
  mv -f "$current.tmp" "$current"
  start_backups
  echo "Staging release passed API, worker, scheduler and candidate checks."
  exit 0
fi

if [[ -f "$current" ]]; then
  read -r old_backend old_frontend < "$current"
  if activate "$old_backend" "$old_frontend" && verify; then
    echo "The previous staging release was restored and passed verification." >&2
  else
    echo "The previous staging release could not be verified after rollback." >&2
  fi
else
  compose stop frontend scheduler queue-worker laravel-api || true
  echo "The first staging release failed verification. Application services were stopped." >&2
fi
exit 1
