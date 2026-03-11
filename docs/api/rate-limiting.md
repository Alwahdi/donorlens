# Rate Limiting

All API endpoints are rate-limited to protect against abuse. Limits are enforced per IP address unless otherwise noted.

## Tiers

| Tier | Limit | Window | Applies To |
|---|---|---|---|
| **Global** | 100 requests | 1 minute | All endpoints (default) |
| **Auth** | 5 requests | 15 minutes | `/api/auth/login`, `/api/auth/register` |
| **MFA** | 10 requests | 15 minutes | `/api/auth/mfa/*` |
| **Password Reset** | 3 requests | 1 hour | `/api/auth/forgot-password`, `/api/auth/reset-password` |

## Key Generation

| Tier | Key Pattern | Notes |
|---|---|---|
| Global | `{ip}` | Per-IP |
| Auth | `{ip}:{email}` | Per-IP per-email combination |
| MFA | `user:{userId}` or `ip:{ip}` | Per-user if authenticated, otherwise per-IP |
| Password Reset | `reset:{ip}` | Per-IP |

## Response Headers

Rate limit state is communicated via standard headers:

| Header | Description |
|---|---|
| `X-RateLimit-Limit` | Maximum requests allowed in the window |
| `X-RateLimit-Remaining` | Requests remaining in the current window |
| `X-RateLimit-Reset` | Unix timestamp when the window resets |
| `Retry-After` | Seconds until the next request is allowed (only on 429) |

## 429 Response

```json
{
  "error": {
    "message": "Too many attempts. Please try again later.",
    "code": "RATE_LIMIT_EXCEEDED",
    "retryAfter": "892"
  }
}
```

## Development

In development mode (`NODE_ENV !== 'production'`), requests from localhost (`127.0.0.1`, `::1`) bypass rate limiting to avoid friction during local development.

## Recommendations

- Cache responses client-side where possible.
- Use exponential backoff when retrying after a 429.
- For bulk operations, use the dedicated `/api/bulk-operations` endpoints instead of making many individual requests.
