#!/usr/bin/env bash
# Practises a full release on this computer with the real deployment script:
# a first release, an update, a broken update that must roll back by itself,
# and a manual rollback. Nothing leaves this computer.
#
#   bash scripts/practise-release.sh           practise, then remove everything
#   bash scripts/practise-release.sh --keep    leave the application running
#   bash scripts/practise-release.sh --remove  remove what --keep left behind
set -euo pipefail

cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
mode="${1:-}"
case "$mode" in
  "" | --keep | --remove) ;;
  *) echo "Use --keep, --remove or no option." >&2; exit 1 ;;
esac

root="$PWD"
# Docker on Windows needs C:/ paths.
if command -v cygpath >/dev/null; then root="$(cygpath -m "$PWD")"; fi
work="$root/output/release-practice"
registry=jobboard-practice-registry
copy_storage=jobboard-practice-copies
registry_port="${PRACTICE_REGISTRY_PORT:-5055}"
images="localhost:$registry_port/jobboard"
export STAGING_PROJECT=jobboard-practice STAGING_PORT="${STAGING_PORT:-3101}"
export STAGING_URL="http://localhost:$STAGING_PORT"
export STAGING_SETTINGS_FILE="$work/settings.env" STAGING_STATE_DIR="$work/state"

# Compose wants both image names for every command, even when it starts nothing new.
compose() {
  STAGING_BACKEND_IMAGE=unused STAGING_FRONTEND_IMAGE=unused docker compose -f docker-compose.staging-release.yml -p "$STAGING_PROJECT" "$@"
}

remove() {
  # Compose needs these values even to remove a project.
  mkdir -p "$work" && touch "$STAGING_SETTINGS_FILE"
  docker rm --force --volumes "$copy_storage" >/dev/null 2>&1 || true
  compose down --volumes --remove-orphans >/dev/null 2>&1 || true
  docker rm --force --volumes "$registry" >/dev/null 2>&1 || true
  docker images --format '{{.Repository}}:{{.Tag}}' | { grep "^$images/" || true; } | xargs -r docker rmi >/dev/null 2>&1 || true
  rm -f "$STAGING_SETTINGS_FILE" "$STAGING_STATE_DIR/current" "$STAGING_STATE_DIR/previous" "$STAGING_STATE_DIR/backup.sh" "$work/candidate"
  rmdir "$STAGING_STATE_DIR" "$work" 2>/dev/null || true
}
if [[ "$mode" == --remove ]]; then
  remove
  echo "Removed the release practice."
  exit 0
fi
finish() {
  status=$?
  if [[ $status -ne 0 ]]; then
    compose logs --no-color --tail 40 laravel-api queue-worker scheduler frontend backup >&2 || true
  fi
  if [[ "$mode" != --keep || $status -ne 0 ]]; then remove; fi
}
step() { printf '\n== %s\n' "$1"; }

# Always practise the first release on an empty server.
remove
trap finish EXIT
mkdir -p "$STAGING_STATE_DIR"
bash scripts/create-staging-settings.sh "$STAGING_SETTINGS_FILE" "$STAGING_URL"
STAGING_CANDIDATE_EMAIL=release-check@jobboard.test
STAGING_CANDIDATE_PASSWORD="$(openssl rand -hex 16)"
export STAGING_CANDIDATE_EMAIL STAGING_CANDIDATE_PASSWORD
docker run -d --name "$registry" -p "127.0.0.1:$registry_port:5000" registry:3 >/dev/null

# Prints name@sha256:digest, the form that the deployment script accepts.
publish() {
  docker push --quiet "$1" >/dev/null
  docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$1" | grep "^${1%:*}@" | head -n 1
}

step "Building the release images"
docker build --quiet --target release -t "$images/backend:first" backend >/dev/null &
backend_build=$!
docker build --quiet --target release -t "$images/frontend:first" frontend >/dev/null
wait "$backend_build"
# The update differs only by a label, which is enough for a new digest.
for service in backend frontend; do
  printf 'FROM %s\nLABEL jobboard.practice=update\n' "$images/$service:first" | docker build --quiet -t "$images/$service:update" - >/dev/null
done
# This version starts and looks healthy, but its API has no routes.
printf 'FROM %s\nUSER root\nRUN echo "<?php" > routes/api.php\nUSER www-data\n' "$images/backend:first" | docker build --quiet -t "$images/backend:broken" - >/dev/null
first_backend="$(publish "$images/backend:first")"
first_frontend="$(publish "$images/frontend:first")"
update_backend="$(publish "$images/backend:update")"
update_frontend="$(publish "$images/frontend:update")"
broken_backend="$(publish "$images/backend:broken")"

deploy() { bash scripts/deploy-jobboard-staging.sh "$@"; }

# Checks the images that really run, not only what the script reported.
expect_running() {
  local service expected container
  for service in laravel-api queue-worker scheduler frontend; do
    expected="$1"
    if [[ "$service" == frontend ]]; then expected="$2"; fi
    container="$(docker ps --filter "label=com.docker.compose.project=$STAGING_PROJECT" --filter "label=com.docker.compose.service=$service" --format '{{.ID}}')"
    [[ -n "$container" && "$(docker inspect --format '{{.Config.Image}}' "$container")" == "$expected" ]] ||
      { echo "$service does not run $expected." >&2; return 1; }
  done
}

step "First release on an empty server"
deploy "$first_backend" "$first_frontend"
expect_running "$first_backend" "$first_frontend"

step "Backup"
# Git Bash on Windows would rewrite a path that starts with one slash.
backup() { compose exec -T backup bash //backup.sh "$@"; }
# Runs SQL as the application's own user.
sql() { compose exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -N -u "$MYSQL_USER" "$MYSQL_DATABASE" -e "$1"' sh "$1"; }
for _ in $(seq 150); do
  if backup health 2>/dev/null; then break; fi
  sleep 2
done
backup health
saved="$(backup list | tail -n 1 | tr -d '\r')"

step "Encrypted copy at another place"
cat >> "$STAGING_SETTINGS_FILE" <<EOF
BACKUP_COPY_URL=http://copy-storage:9000/jobboard/practice
BACKUP_COPY_KEY_ID=practice
BACKUP_COPY_SECRET=$(openssl rand -hex 24)
BACKUP_COPY_PASSWORD=$(openssl rand -hex 24)
EOF
docker run -d --name "$copy_storage" --network "${STAGING_PROJECT}_default" --network-alias copy-storage --env-file "$STAGING_SETTINGS_FILE" \
  -v "$root/scripts/practice-storage.php:/storage.php:ro" --entrypoint php "$images/backend:first" -d memory_limit=1G -S 0.0.0.0:9000 //storage.php >/dev/null
# The new settings start a new container, which sends the backup that is already there.
STAGING_BACKUP_SCRIPT="$STAGING_STATE_DIR/backup.sh" compose up -d --no-deps backup >/dev/null
for _ in $(seq 60); do
  if backup health 2>/dev/null; then break; fi
  sleep 1
done
backup health
[[ "$(backup copies | tr -d '\r')" == "$saved" ]]
# The other place must not be able to read anything.
if docker exec "$copy_storage" sh -c 'cat /tmp/objects/* | tar -t' >/dev/null 2>&1; then
  echo "The copy is not encrypted." >&2
  exit 1
fi

step "Losing the data and the backups on the server"
compose exec -T backup rm -r "//backups/$saved"
[[ -z "$(backup list)" ]]
backup fetch "$saved"
sql 'DELETE FROM users'
[[ "$(sql 'SELECT COUNT(*) FROM users' | tr -d '\r')" == 0 ]]
compose stop laravel-api queue-worker scheduler
backup restore "$saved"
compose start laravel-api queue-worker scheduler
[[ "$(sql "SELECT COUNT(*) FROM users WHERE email = '$STAGING_CANDIDATE_EMAIL'" | tr -d '\r')" == 1 ]]

step "Update"
deploy "$update_backend" "$update_frontend"
expect_running "$update_backend" "$update_frontend"

step "Broken update, which must fail and roll back"
if deploy "$broken_backend" "$update_frontend"; then
  echo "The broken version was accepted." >&2
  exit 1
fi
expect_running "$update_backend" "$update_frontend"
[[ "$(cat "$STAGING_STATE_DIR/current")" == "$update_backend $update_frontend" ]]
# The restored version must still work and still hold the same account.
curl -fsS "$STAGING_URL/api/v1/job-listings?perPage=1" >/dev/null

step "Manual rollback to the first release"
deploy --rollback
expect_running "$first_backend" "$first_frontend"

printf '\nPassed: first release, backup, encrypted copy and restore, update, automatic rollback and manual rollback.\n'
if [[ "$mode" == --keep ]]; then
  printf '%s %s\n' "$STAGING_CANDIDATE_EMAIL" "$STAGING_CANDIDATE_PASSWORD" > "$work/candidate"
  echo "The application runs at $STAGING_URL. The sign-in details are in output/release-practice/candidate."
  echo "Remove it with: bash scripts/practise-release.sh --remove"
fi
