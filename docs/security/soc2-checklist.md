# SOC 2 Type I Preparation Checklist -- DonorLens v2

**Last updated:** 2026-03-14
**Scope:** DonorLens v2 SaaS platform (API, Web, infrastructure)
**Trust Service Criteria:** Security, Availability, Confidentiality

---

## CC1 -- Control Environment

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | Defined roles and permissions (RBAC) | 55+ permissions in `permissions.ts`; roles: owner, admin, member, viewer |
| [x] | Role-based access enforced on all API endpoints | `requirePermission()` middleware on every route |
| [ ] | Formal security policy document | Draft and publish organizational security policy |
| [ ] | Acceptable use policy | Document acceptable use for employees and customers |
| [ ] | Board/management oversight of security program | Designate security officer; establish review cadence |
| [ ] | Background checks for personnel with system access | Document HR screening procedures |
| [ ] | Security awareness training program | Implement annual training with completion tracking |

## CC2 -- Communication and Information

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | Structured logging with PII redaction | Sentry integration strips PII (`infrastructure/observability/sentry.ts`) |
| [x] | Audit log middleware on state-changing operations | `auditLog()` middleware in route chains; `infrastructure/audit/` |
| [x] | Admin audit log viewer | `admin-audit.ts` module for querying audit trail |
| [ ] | Security contact published (`security.txt`) | Create `/.well-known/security.txt` per RFC 9116 |
| [ ] | External-facing security disclosure policy | Publish responsible disclosure program |
| [ ] | Internal security communication channel | Establish Slack channel or equivalent for security alerts |
| [ ] | Customer notification procedure for security events | Document breach notification timeline and process |

## CC3 -- Risk Assessment

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | Weekly dependency vulnerability scanning | GitHub Actions `security-scan.yml` runs every Monday |
| [x] | Container vulnerability scanning (Trivy) | SARIF results uploaded to GitHub Security tab |
| [x] | License compliance checking | GPL-family license detection in CI pipeline |
| [x] | Security test suite | 162 security tests across 10 files |
| [ ] | Formal risk assessment document | Identify and rank threats using NIST or ISO 27005 framework |
| [ ] | Annual risk assessment review | Schedule recurring assessment with documented findings |
| [ ] | Third-party vendor risk assessment | Evaluate Supabase, Stripe, SendGrid, Anthropic, OpenAI |
| [ ] | Data classification policy | Classify PII, financial data, credentials by sensitivity level |

## CC4 -- Monitoring Activities

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | Sentry error tracking with exception capture | `initSentry()` in `server.ts`; captures unhandled exceptions |
| [x] | Prometheus metrics collection | `deploy/prometheus/prometheus.yml` configured |
| [x] | AlertManager rules for operational alerts | `deploy/alertmanager/alertmanager.yml` + `alerts.yml` |
| [x] | Request latency logging (>5s threshold) | Warns on slow requests in server hooks |
| [x] | Database circuit breaker monitoring | 5 consecutive errors triggers degraded state |
| [ ] | Centralized log aggregation (ELK, Datadog, etc.) | Consolidate API/web/infra logs in searchable platform |
| [ ] | SOC 2 compliance monitoring dashboard | Build or procure dashboard tracking control effectiveness |
| [ ] | Anomaly detection for login patterns | Alert on brute-force, credential stuffing, geo-anomalies |
| [ ] | Uptime monitoring with external probes | Configure Pingdom, UptimeRobot, or equivalent |

## CC5 -- Control Activities

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | RBAC enforcement on all API endpoints | `requireAuth` + `requirePermission()` middleware chain |
| [x] | Global rate limiting | `@fastify/rate-limit` with `globalRateLimitConfig` |
| [x] | Org-level rate limiting | `createOrgRateLimiter` for tenant-scoped throttling |
| [x] | AI endpoint rate limiting | Dedicated `aiRateLimitConfig` for AI/LLM routes |
| [x] | CSRF protection (double-submit cookie) | `createCsrfMiddleware` with `x-csrf-token` header |
| [x] | Input validation on all endpoints | Zod schemas; validation errors return 422 |
| [x] | Idempotency keys on write operations | `requireIdempotencyKey()` middleware |
| [x] | Security headers (Helmet) | `@fastify/helmet` with HSTS, CSP configured |
| [x] | Webhook signature verification | Stripe webhook raw body verification |
| [x] | Org verification gate for payments | `requireVerifiedOrg` middleware on donation endpoints |
| [ ] | MFA enforcement for admin/owner roles | `mfa_required` column exists but not enforced |
| [ ] | Session idle timeout (30 min recommended) | Implement token refresh and idle expiry |
| [ ] | Password complexity requirements | Define and enforce via Supabase Auth settings |
| [ ] | API key rotation policy | Document and enforce periodic key rotation |

## CC6 -- Logical and Physical Access Controls

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | JWT authentication (ES256 via Supabase JWKS) | Token verification in `middleware.ts` |
| [x] | httpOnly secure cookies | Cookie-based auth with `Secure` flag on HTTPS |
| [x] | API key authentication with scoped permissions | `PERMISSION_TO_SCOPE` mapping for fine-grained API access |
| [x] | Tenant isolation (org-scoped queries) | `requireTenantContext()` middleware on all org routes |
| [x] | Token revocation capability | JWT blocklist implemented |
| [ ] | SSO enforcement for enterprise plans | SSO infrastructure exists but enforcement is optional |
| [ ] | IP allowlisting option for enterprise | Add configurable IP allowlist per organization |
| [ ] | Privileged access management (PAM) | Document and restrict production server access |
| [ ] | SSH key rotation for deployment credentials | Schedule rotation for `donorlens_deploy` key |
| [ ] | Database access restricted to application service accounts | Audit direct DB access; remove personal credentials |

## CC7 -- System Operations

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | CI/CD pipeline with automated tests | GitHub Actions `ci.yml`: lint, typecheck, 842+ tests |
| [x] | Production deployment via CI/CD | `deploy.yml` with SSH-based deployment |
| [x] | Staging environment | `staging.yml` workflow for pre-production validation |
| [x] | E2E test pipeline | `e2e.yml` workflow |
| [x] | Automated database backups | Backup script + weekly validation (`backup-validation.yml`) |
| [x] | Graceful shutdown with connection draining | 30-second timeout in `server.ts` |
| [x] | In-memory cache size cap (FIFO eviction) | 10,000 entry limit prevents memory exhaustion |
| [ ] | Incident response plan | See `docs/security/incident-response.md` (template created) |
| [ ] | Business continuity / disaster recovery plan | Document RTO/RPO targets and recovery procedures |
| [ ] | Runbook for common operational scenarios | Document on-call procedures, rollback steps |
| [ ] | Backup restoration testing (automated) | Extend `backup-validation.yml` to test full app recovery |

## CC8 -- Change Management

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | Git-based version control | All code in GitHub monorepo |
| [x] | Pull request review process | Branch protection on `main` and `develop` |
| [x] | Automated linting and type checking in CI | ESLint + TypeScript `--noEmit` on every PR |
| [x] | Database migration safety (sequential, versioned) | Kysely migrations in `infrastructure/database/migrations/` |
| [x] | Dependency update automation | Dependabot/Renovate configured |
| [ ] | Change advisory board (CAB) process | Formalize approval for production changes |
| [ ] | Change log / release notes process | Automate changelog generation from conventional commits |
| [ ] | Rollback procedure documentation | Document how to revert deployments and migrations |

## CC9 -- Risk Mitigation

| Status | Control | Evidence / Notes |
|--------|---------|------------------|
| [x] | AES-256-GCM encryption for sensitive data at rest | `infrastructure/encryption/service.ts` (iv:ciphertext:authTag) |
| [x] | TLS in transit (HTTPS enforced) | HSTS enabled when `FRONTEND_URL` is HTTPS |
| [x] | Stripe Connect for payment isolation | Platform fee model; no raw card data stored |
| [x] | PII redaction in error reporting | Sentry scrubs personal data from events |
| [x] | Rate limit violation tracking | `rate_limit_violations` table for forensics |
| [ ] | Encryption at rest documentation | Document what fields are encrypted, key storage, rotation |
| [ ] | Key rotation procedure | Define rotation schedule and procedure for `ENCRYPTION_KEY` |
| [ ] | Data retention and deletion policy | Document retention periods, implement automated purge |
| [ ] | Penetration testing (annual) | Engage third-party firm; document findings and remediation |
| [ ] | Cyber insurance | Evaluate and procure appropriate coverage |

---

## Summary

| Category | Implemented | Remaining | Completion |
|----------|------------|-----------|------------|
| CC1 -- Control Environment | 2 | 5 | 29% |
| CC2 -- Communication | 3 | 4 | 43% |
| CC3 -- Risk Assessment | 4 | 4 | 50% |
| CC4 -- Monitoring | 5 | 4 | 56% |
| CC5 -- Control Activities | 10 | 4 | 71% |
| CC6 -- Access Controls | 5 | 5 | 50% |
| CC7 -- System Operations | 7 | 4 | 64% |
| CC8 -- Change Management | 5 | 3 | 63% |
| CC9 -- Risk Mitigation | 5 | 5 | 50% |
| **Total** | **46** | **38** | **55%** |

## Priority Actions (Pre-Audit)

1. **Formal security policy document** (CC1) -- required for every SOC 2 audit
2. **Incident response plan** (CC7) -- template created at `docs/security/incident-response.md`
3. **Risk assessment document** (CC3) -- auditors will request this on day one
4. **MFA enforcement for privileged roles** (CC5) -- column exists, needs enforcement logic
5. **Encryption key management documentation** (CC9) -- document key storage, rotation, access
6. **Vendor risk assessments** (CC3) -- evaluate all third-party services
7. **Centralized log aggregation** (CC4) -- needed for audit trail queries
8. **Data classification and retention policy** (CC9) -- classify all data types, set retention periods
