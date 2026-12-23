#!/usr/bin/env sh
set -e

# Earlier images ran as root and may have left files this user cannot change.
blocked="$(find storage bootstrap/cache ! -writable -print -quit 2>/dev/null || true)"
if [ -n "$blocked" ]; then
    echo "$blocked is not writable by user $(id -u). See 'Container users' in README.md." >&2
    exit 1
fi

if [ ! -d vendor ]; then
    composer install
fi

mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs

php artisan migrate --force --no-interaction

php-fpm -D
nginx -g "daemon off;"
