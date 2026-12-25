FROM php:8.4-fpm AS base

WORKDIR /var/www/html

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
    git \
    nginx \
    unzip \
    libicu-dev \
    libjpeg62-turbo-dev \
    libpng-dev \
    libsqlite3-dev \
    libpq-dev \
    libwebp-dev \
    libzip-dev \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install \
    bcmath \
    exif \
    gd \
    intl \
    pcntl \
    pdo_mysql \
    pdo_pgsql \
    pdo_sqlite \
    zip \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && rm -rf /var/lib/apt/lists/*

ARG ENABLE_PCOV=0
RUN if [ "$ENABLE_PCOV" = "1" ]; then pecl install pcov-1.0.12 && docker-php-ext-enable pcov; fi

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY docker/laravel/nginx.conf /etc/nginx/sites-available/default
COPY docker/laravel/start-container.sh /usr/local/bin/start-container

# Let nginx run without root: its PID, logs and buffers belong to www-data.
RUN chmod +x /usr/local/bin/start-container \
    && sed -i -e '/^user /d' -e 's#^pid .*#pid /run/nginx/nginx.pid;#' /etc/nginx/nginx.conf \
    && install -d -o www-data -g www-data -m 0775 /run/nginx \
    && chown -R www-data:www-data /var/lib/nginx /var/log/nginx \
    && chmod -R g+rwX /var/lib/nginx /var/log/nginx

# www-data cannot write to its home directory.
ENV COMPOSER_HOME=/tmp/composer

EXPOSE 80

CMD ["start-container"]

# Application code stays owned by root, so the running app cannot change it.
FROM base AS release
COPY . .
RUN COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && test ! -f .env \
    && rm -rf /tmp/composer \
    && mkdir -p storage/app/private storage/framework/cache storage/framework/sessions storage/framework/views storage/logs \
    && chown -R www-data:www-data storage bootstrap/cache
USER www-data

# New named volumes copy the owner and mode of these directories.
FROM base AS development
RUN install -d -o www-data -g www-data -m 0775 storage storage/app storage/app/private /e2e
USER www-data
