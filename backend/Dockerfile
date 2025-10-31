FROM composer:2 AS vendor
WORKDIR /app
COPY src/composer.json src/composer.lock* ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-progress
COPY src/ ./

FROM php:8.3-fpm-alpine AS php
RUN apk add --no-cache postgresql-dev libzip-dev icu-dev && \
    docker-php-ext-configure intl && \
    docker-php-ext-install pdo pdo_pgsql intl
COPY --from=vendor /app /var/www/html
COPY php/php.ini /usr/local/etc/php/conf.d/99-custom.ini
WORKDIR /var/www/html
RUN mkdir -p /var/www/html/uploads/products /var/www/html/uploads/stores /var/www/html/cache/htmlpurifier && \
    chown -R www-data:www-data /var/www/html && \
    chmod -R 775 /var/www/html/uploads /var/www/html/cache
EXPOSE 9000
CMD ["php-fpm"]

FROM nginx:stable-alpine AS nginx
RUN apk add --no-cache curl
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
WORKDIR /var/www/html
COPY --from=vendor /app /var/www/html
RUN mkdir -p /var/www/html/uploads && \
    chown -R nginx:nginx /var/www/html/uploads
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
