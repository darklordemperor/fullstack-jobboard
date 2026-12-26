# Nginx and PHP

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why might a request fail before Laravel validation?

A resume upload crosses the web server before reaching a controller. The web server has its own request size and routing rules.

```mermaid
flowchart TD
    A["Incoming request"] --> B["Resolve path"]
    B --> C["Serve existing file"]
    B --> D["Forward PHP entry point"]
```

## Follow the implementation

[nginx.conf · L3–10](../../backend/docker/laravel/nginx.conf#L3-L10)

```nginx
    server_name _;
    root /var/www/html/public;
    index index.php index.html;

    client_max_body_size 20M;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
```

Nginx serves from public and limits request bodies to 20M. A path without a matching file falls through to the PHP entry point.

[nginx.conf · L13–17](../../backend/docker/laravel/nginx.conf#L13-L17)

```nginx
    location ~ \.php$ {
        fastcgi_pass 127.0.0.1:9000;
        fastcgi_index index.php;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
```

FastCGI forwards PHP execution to the local process on port 9000 and supplies the script path.

## Failure and recovery

A gateway size rejection can precede application validation. The transport ceiling is not an allowance for a 20M resume. Check upload rules separately.

## What to check

Inspect the Nginx location blocks. Resolve a synthetic /api/v1/job-listings request with no matching file. Expect index.php to receive the query string.

Related · [Database test isolation](isolated-tests.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [HTTP routing and Docker DNS](networking.md) · Next · [OpenAPI compatibility](contracts.md)
