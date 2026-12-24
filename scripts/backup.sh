#!/usr/bin/env bash
# Runs inside the "backup" container of docker-compose.staging-release.yml.
#
#   daily          back up every day at BACKUP_TIME (UTC) and remove old copies
#   now            make one backup straight away
#   test NAME      restore a backup into a separate, temporary database server
#   restore NAME   replace the real database with a backup (stop the application first)
#   list           show the finished backups
#   health         fail when the last good backup is more than 26 hours old
set -euo pipefail

backups="${BACKUP_FOLDER:-/backups}"
files="${BACKUP_FILES:-/storage/app}"
keep_days="${BACKUP_KEEP_DAYS:-14}"
time_of_day="${BACKUP_TIME:-02:30}"
host="${DB_HOST:-mysql}"
name_pattern='^[0-9]{8}T[0-9]{6}Z$'
umask 077

fail() { echo "Backup error: $*" >&2; exit 1; }
[[ "$keep_days" =~ ^[1-9][0-9]*$ ]] || fail "BACKUP_KEEP_DAYS must be a whole number of days, 1 or more."
[[ "$time_of_day" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || fail "BACKUP_TIME must look like 02:30."

client() { MYSQL_PWD="$MYSQL_PASSWORD" "$1" --host="$host" --user="$MYSQL_USER" "${@:2}"; }

finished() {
  local folder
  for folder in "$backups"/*/; do
    folder="$(basename "$folder")"
    if [[ "$folder" =~ $name_pattern ]]; then echo "$folder"; fi
  done
}

chosen() {
  [[ "${1:-}" =~ $name_pattern && -d "$backups/$1" ]] || fail "Give the name of a backup from the list."
  echo "$backups/$1"
}

# Everything runs in a new server without a network, so the real database is never touched.
test_restore() (
  folder="$1"
  (cd "$folder" && sha256sum --check --quiet checksums) || fail "the files changed after they were written."
  work="$(mktemp -d)"
  server=""
  stop() {
    if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi
    rm -rf "$work"
  }
  trap stop EXIT
  mkdir "$work/data"
  chown -R mysql "$work"
  # This server is thrown away, so it does not have to survive a power cut. That saves minutes on a slow disk.
  options=(--no-defaults --user=mysql --datadir="$work/data" --log-error="$work/server.log"
    --innodb-flush-method=nosync --innodb-flush-log-at-trx-commit=0 --innodb-doublewrite=OFF)
  mysqld "${options[@]}" --initialize-insecure || fail "the test server could not be created."
  mysqld "${options[@]}" --socket="$work/socket" --pid-file="$work/pid" --skip-networking --mysqlx=OFF \
    --skip-log-bin --innodb-buffer-pool-size=64M &
  server=$!
  local_client() { mysql --no-defaults --socket="$work/socket" --user=root "$@"; }
  for _ in $(seq 60); do
    if local_client -e 'SELECT 1' >/dev/null 2>&1; then break; fi
    sleep 1
  done
  local_client -e 'CREATE DATABASE restored'
  gunzip -c "$folder/database.sql.gz" | local_client restored
  expected="$(gunzip -c "$folder/database.sql.gz" | grep -c '^CREATE TABLE ')"
  restored="$(local_client -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'restored' AND table_type = 'BASE TABLE'")"
  migrations="$(local_client -N -e 'SELECT COUNT(*) FROM restored.migrations')"
  [[ "$restored" == "$expected" && "$migrations" -gt 0 ]] || fail "restored $restored of $expected tables."
  stored="$(tar -tzf "$folder/private-files.tar.gz" | grep -vc '/$' || true)"
  echo "Test restore passed: $restored tables and $stored private files."
)

back_up() (
  mkdir "$backups/.lock" 2>/dev/null || fail "another backup is running."
  trap 'rm -rf "$backups/.lock"' EXIT
  # Left behind when the computer stopped in the middle of a backup.
  rm -rf "$backups"/.partial-*
  name="$(date -u +%Y%m%dT%H%M%SZ)"
  folder="$backups/.partial-$name"
  trap 'rm -rf "$folder" "$backups/.lock"' EXIT
  [[ -d "$files" ]] || fail "the private files are not available at $files."
  mkdir "$folder"
  # The database goes first: a file added meanwhile is an extra, never a missing one.
  client mysqldump --no-tablespaces --single-transaction --set-gtid-purged=OFF "$MYSQL_DATABASE" | gzip > "$folder/database.sql.gz"
  gunzip -c "$folder/database.sql.gz" | tail -n 1 | grep -q '^-- Dump completed' || fail "the database copy is not complete."
  mkdir -p "$folder/empty/private"
  if [[ -d "$files/private" ]]; then
    # Exit code 1 only means that a file changed while it was read.
    tar -czf "$folder/private-files.tar.gz" -C "$files" private || [[ $? -eq 1 ]]
  else
    tar -czf "$folder/private-files.tar.gz" -C "$folder/empty" private
  fi
  rm -r "$folder/empty"
  (cd "$folder" && sha256sum database.sql.gz private-files.tar.gz > checksums)
  test_restore "$folder"
  mv "$folder" "$backups/$name"
  date -u +%s > "$backups/last-success"
  echo "Backup $name is ready ($(du -sh "$backups/$name" | cut -f1))."
  # Old copies go only after a new one passed its test restore.
  limit="$(date -u -d "$keep_days days ago" +%Y%m%dT%H%M%SZ)"
  for old in $(finished); do
    if [[ "$old" < "$limit" ]]; then
      rm -rf "${backups:?}/$old"
      echo "Removed old backup $old."
    fi
  done
)

last_success_age() {
  local at=0
  if [[ -r "$backups/last-success" ]]; then at="$(< "$backups/last-success")"; fi
  echo $(($(date -u +%s) - at))
}

seconds_until_next() {
  local now next
  now="$(date -u +%s)"
  next="$(date -u -d "$time_of_day" +%s)"
  if ((next <= now)); then next="$(date -u -d "tomorrow $time_of_day" +%s)"; fi
  echo $((next - now))
}

case "${1:-}" in
  now) back_up ;;
  test)
    folder="$(chosen "${2:-}")"
    test_restore "$folder"
    ;;
  list) finished ;;
  health) (($(last_success_age) < 26 * 3600)) || fail "there is no good backup from the last 26 hours." ;;
  restore)
    folder="$(chosen "${2:-}")"
    test_restore "$folder"
    # A clean database, so tables that are newer than the backup do not stay behind.
    client mysql -e "DROP DATABASE \`$MYSQL_DATABASE\`; CREATE DATABASE \`$MYSQL_DATABASE\`"
    gunzip -c "$folder/database.sql.gz" | client mysql "$MYSQL_DATABASE"
    echo "The database now holds backup $2."
    ;;
  daily)
    trap 'exit 0' TERM INT
    # Nothing else can be running in a container that just started.
    rm -rf "$backups/.lock"
    wait_for() { sleep "$1" & wait $!; }
    # Catch up after a day when the server was off.
    if (($(last_success_age) < 24 * 3600)); then wait_for "$(seconds_until_next)"; fi
    while true; do
      # A new shell keeps "stop on any error" working inside the backup.
      if bash "$0" now; then
        wait_for "$(seconds_until_next)"
      else
        echo "The backup failed. Trying again in one hour." >&2
        wait_for 3600
      fi
    done
    ;;
  *) fail "use daily, now, test, restore, list or health." ;;
esac
