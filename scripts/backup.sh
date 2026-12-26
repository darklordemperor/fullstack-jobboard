#!/usr/bin/env bash
# Runs inside the "backup" container of docker-compose.staging-release.yml.
#
#   daily          back up every day at BACKUP_TIME (UTC) and remove old copies
#   now            make one backup straight away
#   test NAME      restore a backup into a separate, temporary database server
#   restore NAME   replace the real database with a backup (stop the application first)
#   list           show the finished backups
#   health         fail when the last good backup is more than 26 hours old
#
# With BACKUP_COPY_URL set, every finished backup is also encrypted and sent to storage
# at another place that speaks the S3 protocol, such as Cloudflare R2 or Backblaze B2:
#
#   copy           send the backups that are not there yet
#   copies         show the backups at the other place
#   fetch NAME     bring one back, decrypt it and test it; then use "restore NAME"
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

copy_url="${BACKUP_COPY_URL:-}"
copy_url="${copy_url%/}"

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

sha256() { sha256sum "$@" | cut -d ' ' -f 1; }
hex() { od -An -tx1 -v | tr -d ' \n'; }
unhex() { printf '%b' "$(sed 's/../\\x&/g')"; }

# HMAC-SHA256 of the text on standard input. The key is hex and never appears in the list of processes.
hmac() {
  local key="$1" inner="" outer="" i
  if ((${#key} > 128)); then key="$(unhex <<< "$key" | sha256)"; fi
  while ((${#key} < 128)); do key+=00; done
  for ((i = 0; i < 128; i += 2)); do
    printf -v inner '%s\\x%02x' "$inner" $((16#${key:i:2} ^ 0x36))
    printf -v outer '%s\\x%02x' "$outer" $((16#${key:i:2} ^ 0x5c))
  done
  inner="$({ printf '%b' "$inner"; cat; } | sha256)"
  { printf '%b' "$outer"; unhex <<< "$inner"; } | sha256
}

# Prints the Authorization header (AWS Signature Version 4): method, host, path, query, content hash, time.
signature() {
  local day="${6%T*}" region="${BACKUP_COPY_REGION:-auto}" signed="host;x-amz-content-sha256;x-amz-date" request key part
  request="$(printf '%s\n%s\n%s\nhost:%s\nx-amz-content-sha256:%s\nx-amz-date:%s\n\n%s\n%s' "$1" "$3" "$4" "$2" "$5" "$6" "$signed" "$5" | sha256)"
  key="$(printf 'AWS4%s' "$BACKUP_COPY_SECRET" | hex)"
  for part in "$day" "$region" s3 aws4_request; do key="$(printf '%s' "$part" | hmac "$key")"; done
  printf 'AWS4-HMAC-SHA256 Credential=%s/%s/%s/s3/aws4_request,SignedHeaders=%s,Signature=%s' "$BACKUP_COPY_KEY_ID" "$day" "$region" "$signed" \
    "$(printf 'AWS4-HMAC-SHA256\n%s\n%s/%s/s3/aws4_request\n%s' "$6" "$day" "$region" "$request" | hmac "$key")"
}

# METHOD PATH QUERY CONTENT-HASH [curl options]
storage() {
  local now
  now="$(date -u +%Y%m%dT%H%M%SZ)"
  curl --silent --show-error --fail --connect-timeout 20 --speed-limit 1000 --speed-time 120 \
    --request "$1" --header "x-amz-date: $now" --header "x-amz-content-sha256: $4" \
    --header "Authorization: $(signature "$1" "${copy_origin#*://}" "$2" "$3" "$4" "$now")" "${@:5}" "$copy_origin$2${3:+?$3}"
}

# Checked only here, so a mistake in these settings never stops the backups on this server.
need_copy_settings() {
  # Plain http is only for a service in the same Docker network, which has a name without dots.
  [[ "$copy_url" =~ ^(https://[a-z0-9.-]+(:[0-9]+)?|http://[a-z0-9-]+(:[0-9]+)?)(/[A-Za-z0-9._-]+)+$ ]] ||
    fail "BACKUP_COPY_URL must look like https://storage.example.com/bucket or https://storage.example.com/bucket/folder."
  [[ -n "${BACKUP_COPY_KEY_ID:-}" && -n "${BACKUP_COPY_SECRET:-}" ]] || fail "set BACKUP_COPY_KEY_ID and BACKUP_COPY_SECRET."
  local password="${BACKUP_COPY_PASSWORD:-}"
  ((${#password} >= 20)) || fail "BACKUP_COPY_PASSWORD needs 20 characters or more."
  copy_origin="$(grep -oE '^https?://[^/]+' <<< "$copy_url")"
  copy_path="${copy_url#"$copy_origin"}"
}

# The key only has to write, read and list. Old copies are removed by a rule of the storage itself,
# so somebody who takes over this server cannot delete them with this key.
copy_missing() (
  need_copy_settings
  sealed="$(mktemp "$backups/.sealed-XXXXXX")"
  trap 'rm -f "$sealed"' EXIT
  for name in $(finished); do
    if [[ -e "$backups/$name/copied" ]]; then continue; fi
    tar -cf - -C "$backups/$name" database.sql.gz private-files.tar.gz checksums |
      openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_COPY_PASSWORD -out "$sealed"
    # The storage refuses the file when it does not match this hash.
    storage PUT "$copy_path/$name.tar.enc" "" "$(sha256 "$sealed")" --upload-file "$sealed" --output /dev/null ||
      fail "backup $name could not be sent to the other place."
    touch "$backups/$name/copied"
    echo "Backup $name is also at the other place."
  done
  date -u +%s > "$backups/last-copy"
)

copies() {
  local bucket folder=""
  need_copy_settings
  bucket="$(cut -d / -f 1-2 <<< "$copy_path")"
  if [[ "$copy_path" != "$bucket" ]]; then folder="${copy_path#"$bucket"/}/"; fi
  storage GET "$bucket" "list-type=2&prefix=${folder//\//%2F}" "$(sha256 < /dev/null)" |
    { grep -oE '[0-9]{8}T[0-9]{6}Z\.tar\.enc</Key>' || true; } | cut -d . -f 1
}

fetch() (
  need_copy_settings
  name="${1:-}"
  [[ "$name" =~ $name_pattern ]] || fail "Give the name of a backup from the copies."
  [[ ! -e "$backups/$name" ]] || fail "backup $name is already here."
  folder="$(mktemp -d "$backups/.partial-XXXXXX")"
  trap 'rm -rf "$folder"' EXIT
  storage GET "$copy_path/$name.tar.enc" "" "$(sha256 < /dev/null)" --output "$folder/sealed" || fail "backup $name could not be fetched."
  mkdir "$folder/open"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_COPY_PASSWORD -in "$folder/sealed" 2>/dev/null |
    tar -xf - -C "$folder/open" database.sql.gz private-files.tar.gz checksums 2>/dev/null ||
    fail "backup $name could not be decrypted. Is BACKUP_COPY_PASSWORD the one it was made with?"
  test_restore "$folder/open"
  touch "$folder/open/copied"
  mv "$folder/open" "$backups/$name"
  echo "Backup $name is back. Use it with: restore $name"
)

age_of() {
  local at=0
  if [[ -r "$backups/$1" ]]; then at="$(< "$backups/$1")"; fi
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
  copy) copy_missing ;;
  copies) copies ;;
  fetch) fetch "${2:-}" ;;
  health)
    (($(age_of last-success) < 26 * 3600)) || fail "there is no good backup from the last 26 hours."
    [[ -z "$copy_url" ]] || (($(age_of last-copy) < 26 * 3600)) || fail "no backup reached the other place in the last 26 hours."
    ;;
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
    rm -f "$backups"/.sealed-*
    # A failed copy is tried every hour, but never holds up the next backup.
    copy_then_wait() {
      until [[ -z "$copy_url" ]] || bash "$0" copy || (($(seconds_until_next) <= 3600)); do
        echo "The copy failed. Trying again in one hour." >&2
        wait_for 3600
      done
      wait_for "$(seconds_until_next)"
    }
    # Catch up after a day when the server was off.
    if (($(age_of last-success) < 24 * 3600)); then copy_then_wait; fi
    while true; do
      # A new shell keeps "stop on any error" working inside the backup.
      if bash "$0" now; then
        copy_then_wait
      else
        echo "The backup failed. Trying again in one hour." >&2
        wait_for 3600
      fi
    done
    ;;
  *) fail "use daily, now, test, restore, list, health, copy, copies or fetch." ;;
esac
