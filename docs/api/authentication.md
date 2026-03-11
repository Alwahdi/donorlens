# Authentication

DonorLens API uses JWT-based authentication with Supabase as the identity provider. Tokens are issued on login and passed to the API via one of two mechanisms.

## Token Delivery

### 1. Authorization Header (recommended for SDKs and server-to-server)

```
Authorization: Bearer <jwt_token>
```

### 2. httpOnly Cookie (used by the web app)

On successful login or token refresh, the API sets a `dl-access-token` httpOnly cookie. The browser sends it automatically on subsequent requests. A companion `dl-refresh-token` cookie enables silent refresh.

| Cookie | HttpOnly | Secure | SameSite | Max-Age |
|---|---|---|---|---|
| `dl-access-token` | Yes | Yes (HTTPS) | Strict | 3600 |
| `dl-refresh-token` | Yes | Yes (HTTPS) | Strict | 604800 |

## JWT Structure

Tokens are ES256 JWTs issued by Supabase. The API validates them against the JWKS endpoint at `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`.

**Claims used by the API:**

| Claim | Purpose |
|---|---|
| `sub` | User ID (mapped to `request.user.id`) |
| `email` | User email |
| `aud` | Always `"authenticated"` |
| `exp` | Expiration timestamp |

## CSRF Protection

State-changing requests (POST, PUT, PATCH, DELETE) from browser clients must include a CSRF token using the double-submit cookie pattern:

1. Read the `dl-csrf-token` cookie value.
2. Send it as the `x-csrf-token` request header.

CSRF validation is skipped for:
- Requests with `Authorization: Bearer` header (non-browser clients)
- Webhook endpoints (`/api/payments/webhook`, `/api/communications/webhook/sendgrid`)
- Public routes (`/public/*`, `/api/auth/login`, `/api/auth/register`)

## Multi-Tenant Context

After authentication, most endpoints require a tenant (organization) context. The middleware chain is:

```
requireAuth -> requireTenantContext() -> requirePermission(X)
```

The organization is resolved from the authenticated user's membership. All data access is scoped to the resolved organization.

## Public Endpoints

The following paths bypass authentication:

| Path | Purpose |
|---|---|
| `/health/*` | Health checks |
| `/api/auth/register` | User registration |
| `/api/auth/login` | Login |
| `/api/auth/refresh` | Token refresh |
| `/api/auth/forgot-password` | Password reset request |
| `/api/auth/reset-password` | Password reset completion |
| `/api/auth/verify-email` | Email verification |
| `/public/campaigns/*` | Public campaign pages |
| `/public/events/*` | Public event pages |
| `/public/forms/*` | Public donation forms |
| `/public/donor-portal/*` | Recurring donation self-service |
| `/api/payments/webhook` | Stripe webhook |
| `/api/early-access` | Early access signup |

## Error Responses

| Status | Code | Meaning |
|---|---|---|
| 401 | `AUTHENTICATION_REQUIRED` | Missing or invalid token |
| 401 | `TOKEN_EXPIRED` | JWT has expired — refresh and retry |
| 403 | `FORBIDDEN` | Valid token but insufficient permissions |
| 403 | `CSRF_INVALID` | Missing or mismatched CSRF token |
| 429 | `RATE_LIMIT_EXCEEDED` | Too many requests |
