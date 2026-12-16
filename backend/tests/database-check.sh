#!/bin/sh
set -eu
case "$DB_CONNECTION:$DB_HOST:$DB_PORT" in
    pgsql:test-postgres:5432|mysql:test-mysql:3306) ;;
    *) echo "Expected an isolated database service" >&2; exit 2 ;;
esac
[ "$APP_ENV" = testing ] && [ "$DB_DATABASE" = board_test ] && [ "$DB_USERNAME" = board_test ] && [ -z "${DB_URL:-}" ] || exit 2
export APP_CONFIG_CACHE="/tmp/database-check-$$.php"
php artisan migrate --force
php artisan migrate:reset --force
php artisan migrate --force

config=$(mktemp ./phpunit.engine.XXXXXX)
trap 'rm -f "$config"' EXIT
sed -e "s/value=\"sqlite\"/value=\"$DB_CONNECTION\"/" -e 's/value=":memory:"/value="board_test"/' phpunit.xml > "$config"
php vendor/bin/pest --configuration "$config" --compact
