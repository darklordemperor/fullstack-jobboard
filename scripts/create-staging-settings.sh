#!/usr/bin/env bash
# Writes the settings file for a staging server, with new random secrets.
# Usage: bash scripts/create-staging-settings.sh <file outside Git> <public URL>
set -euo pipefail

file="${1:?Give the path of the settings file to create.}"
url="${2:?Give the public URL, such as https://staging.example.com.}"
url="${url%/}"
if [[ ! "$url" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?$ ]]; then
  echo "The URL must look like https://staging.example.com." >&2
  exit 1
fi
host="${url#*://}"
secure=true
if [[ "$url" == http://* ]]; then
  if [[ ! "$host" =~ ^(localhost|127\.0\.0\.1)(:[0-9]+)?$ ]]; then
    echo "Use https for every address other than localhost." >&2
    exit 1
  fi
  secure=false
fi
# Replacing the secrets of a running server would lock it out of its own data.
if [[ -e "$file" ]]; then
  echo "$file already exists and was left unchanged." >&2
  exit 1
fi
folder="$(dirname -- "$file")"
if git -C "$folder" rev-parse --is-inside-work-tree >/dev/null 2>&1 &&
  ! git -C "$folder" check-ignore -q "$(basename -- "$file")"; then
  echo "$file could be committed to Git. Choose a path outside the repository." >&2
  exit 1
fi

umask 077
password="$(openssl rand -hex 24)"
cat > "$file" <<EOF
APP_NAME="Job Board"
APP_KEY=base64:$(openssl rand -base64 32)
APP_URL=$url
FRONTEND_URL=$url
SANCTUM_STATEFUL_DOMAINS=$host
CORS_ALLOWED_ORIGINS=$url
SESSION_SECURE_COOKIE=$secure
LOG_CHANNEL=stderr
MAIL_FROM_ADDRESS=staging@jobboard.test
DB_CONNECTION=mysql
DB_PORT=3306
DB_DATABASE=jobboard
DB_USERNAME=jobboard
DB_PASSWORD=$password
MYSQL_DATABASE=jobboard
MYSQL_USER=jobboard
MYSQL_PASSWORD=$password
MYSQL_ROOT_PASSWORD=$(openssl rand -hex 24)
PUSH_PRIVATE_KEY=$(openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -outform DER | openssl base64 -A)
EOF
echo "Created $file."
