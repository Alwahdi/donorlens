---
sidebar_position: 4
---

# Authentication

DonationLink uses JWT-based authentication with support for refresh tokens.

## Authentication Flow

1. User logs in with email/password
2. Server returns access token + refresh token
3. Client stores tokens (access in memory, refresh in httpOnly cookie)
4. Each request includes access token in Authorization header
5. When access token expires, use refresh token to get new access token

## Tokens

### Access Token
- Short-lived (15 minutes)
- Contains user info and permissions
- Sent in Authorization header

### Refresh Token
- Long-lived (30 days)
- Stored in httpOnly cookie
- Used to obtain new access tokens

## Protected Routes

All `/api/*` routes require authentication except:
- `/api/auth/login`
- `/api/auth/register`
- `/api/auth/refresh`
- `/public/*`

## Password Security

Passwords are:
- Hashed with Argon2
- Never stored in plain text
- Validated against common passwords
