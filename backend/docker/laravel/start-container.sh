#!/usr/bin/env sh
set -e

if [ ! -d vendor ]; then
    composer install
fi

mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache

php artisan migrate --force --no-interaction

php-fpm -D
nginx -g "daemon off;"
