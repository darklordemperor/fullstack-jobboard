FROM php:8.4-fpm AS base

WORKDIR /var/www/html

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
    git \
    nginx \
    unzip \
    libicu-dev \
    libsqlite3-dev \
    libpq-dev \
    libzip-dev \
    && docker-php-ext-install \
    bcmath \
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

RUN chmod +x /usr/local/bin/start-container

EXPOSE 80

CMD ["start-container"]

FROM base AS release
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY . .
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && test ! -f .env

FROM base AS development
