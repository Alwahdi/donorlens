# DonorLens API Test Suite

Comprehensive test suite for the 10/10 enterprise authentication system.

## Test Structure

```
test/
├── security/           # Security-focused unit tests (✅ 43 tests passing)
│   ├── auth-security.test.ts       # JWT token structure and validation
│   ├── token-blocklist.test.ts     # Token revocation logic
│   ├── csrf-protection.test.ts     # CSRF double-submit pattern
│   └── rate-limiting.test.ts       # Rate limit configurations
│
├── integration/        # Integration tests (⚠️  Requires local PostgreSQL)
│   ├── mfa-flow.test.ts            # Complete MFA enrollment and challenge flow
│   ├── session-management.test.ts  # Session tracking and revocation
│   └── auth-flow.test.ts           # Login, logout, refresh, revoke-all
│
└── helpers/           # Test utilities
    ├── auth.helper.ts       # Token creation, user factories
    └── database.helper.ts   # Seeding functions, cleanup
```
