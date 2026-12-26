# HTTP routing and Docker DNS

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#delivery-and-operations) · Delivery and operations

## Why does a browser call port 3000 for a Laravel route?

The browser requests a relative path on the Next.js origin. A rewrite forwards it inside the server network without exposing Docker service names to the browser.

```mermaid
flowchart TD
    A["Relative browser URL"] --> B["Next rewrite"]
    B --> C["Laravel via configured host"]
    B --> D["Proxy error if unreachable"]
```

## Follow the implementation

[laravelApiUrl.ts · L1–7](../../frontend/src/infrastructure/http/laravelApiUrl.ts#L1-L7)

```ts
export function laravelApiUrl(): string {
  return (
    process.env.NEXT_INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000"
  );
}
```

The internal URL wins over the public variable. Host runs without either value default to localhost port 8000.

[next.config.ts · L17–24](../../frontend/next.config.ts#L17-L24)

```ts
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
      {
        source: "/sanctum/:path*",
        destination: `${apiUrl}/sanctum/:path*`,
      },
```

Both API and Sanctum paths are forwarded. In development Compose the internal destination is laravel-api on port 80.

## Failure and recovery

A working direct API with broken browser login suggests checking the rewrite and cookie origin. localhost inside a container points back to that container.

## What to check

Compare the two rewrite destinations and the chosen environment profile. On a running demo inspect the login request path without copying cookie values. Expect the frontend origin.

Related · [OpenAPI compatibility](contracts.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Optional Slack alerts](alerts.md) · Next · [Nginx and PHP](web-entry.md)
