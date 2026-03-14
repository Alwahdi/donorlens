# Incident Response Plan -- DonorLens v2

**Last updated:** 2026-03-14
**Owner:** [Security Officer -- TBD]
**Review cadence:** Quarterly

---

## 1. Purpose

This document defines the process for identifying, responding to, and recovering from security incidents affecting the DonorLens platform, its infrastructure, or customer data.

## 2. Scope

Covers all components of the DonorLens v2 production environment:
- API server (`apps/api`) and supporting infrastructure
- Web application (`apps/web`)
- PostgreSQL database and Redis cache
- Third-party integrations (Supabase, Stripe, SendGrid, Anthropic, OpenAI)
- CI/CD pipeline and deployment infrastructure (DigitalOcean, GitHub Actions, GHCR)

## 3. Severity Levels

| Level | Definition | Examples | Response Time |
|-------|-----------|----------|---------------|
| **SEV-1 Critical** | Active data breach or system compromise | Unauthorized data access, credential leak, ransomware | Immediate (< 15 min) |
| **SEV-2 High** | Service outage or significant security vulnerability | Production down, exploitable CVE, authentication bypass | < 1 hour |
| **SEV-3 Medium** | Degraded service or potential vulnerability | Elevated error rates, suspicious activity, dependency CVE | < 4 hours |
| **SEV-4 Low** | Minor issue with no immediate impact | Failed login spikes, non-exploitable finding, policy gap | < 24 hours |

## 4. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **Incident Commander (IC)** | Coordinates response, makes escalation decisions, owns communication |
| **Technical Lead** | Investigates root cause, implements containment and remediation |
| **Communications Lead** | Manages internal and external notifications |
| **Executive Sponsor** | Authorizes major decisions (e.g., public disclosure, service shutdown) |

## 5. Incident Response Phases

### Phase 1: Detection and Triage

**Sources of detection:**
- Sentry alerts (application errors, unhandled exceptions)
- AlertManager notifications (infrastructure metrics)
- Security scan results (weekly Trivy + dependency audit)
- Rate limit violation alerts
- Database circuit breaker triggers
- Customer reports
- Third-party notifications (Stripe, Supabase)

**Triage steps:**
1. Acknowledge the alert within the response time for the severity level
2. Assign an Incident Commander
3. Create an incident channel (Slack/Teams) or tracking issue
4. Determine severity level using the table above
5. Begin an incident log with timestamps

### Phase 2: Containment

**Immediate actions by severity:**

**SEV-1 / SEV-2:**
- Revoke compromised credentials (JWT blocklist, API key deactivation)
- Isolate affected systems (network rules, disable endpoints)
- Rotate secrets: `ENCRYPTION_KEY`, `JWT_SECRET`, Supabase service key, Stripe keys
- If data exfiltration suspected: capture forensic snapshots before remediation
- Notify executive sponsor

**SEV-3 / SEV-4:**
- Apply rate limiting or IP blocking as needed
- Deploy targeted fix or configuration change
- Monitor for escalation

**Key infrastructure commands:**
```bash
# Force recreate containers with new env vars
ssh root@206.189.74.132 "cd /opt/donorlens && docker compose up -d --force-recreate"

# Check recent API logs for suspicious activity
ssh root@206.189.74.132 "docker logs donorlens-api --since 1h 2>&1 | tail -500"

# Review audit logs via admin API
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://$API_HOST/api/admin/audit?limit=100
```

### Phase 3: Eradication

1. Identify the root cause (code vulnerability, misconfiguration, compromised credential)
2. Develop and test a fix in a non-production environment
3. Deploy the fix through the standard CI/CD pipeline (`deploy.yml`)
4. Verify the fix resolves the issue without introducing regressions
5. If a dependency is the cause: update, rebuild, and redeploy containers

### Phase 4: Recovery

1. Restore normal operations (re-enable disabled endpoints, remove IP blocks)
2. Verify system health:
   - API health endpoint returns 200
   - Database connections healthy (circuit breaker in closed state)
   - Redis cache operational
   - All AlertManager alerts resolved
3. If data was affected: restore from backups (validated weekly via `backup-validation.yml`)
4. Monitor closely for 24-48 hours post-recovery

### Phase 5: Post-Incident Review

**Timeline:** Complete within 5 business days of incident resolution.

**Post-mortem template:**

```
## Incident Post-Mortem: [INCIDENT-YYYY-NNN]

**Date:** YYYY-MM-DD
**Severity:** SEV-X
**Duration:** X hours Y minutes
**Incident Commander:** [Name]

### Summary
[1-2 sentence description of what happened]

### Timeline (UTC)
- HH:MM - [Event]
- HH:MM - [Event]

### Root Cause
[What caused the incident]

### Impact
- Users affected: [count or scope]
- Data affected: [description]
- Downtime: [duration]

### Resolution
[What was done to fix it]

### Action Items
| Action | Owner | Due Date | Status |
|--------|-------|----------|--------|
| [Action] | [Name] | YYYY-MM-DD | Open |

### Lessons Learned
[What we learned, what went well, what could improve]
```

## 6. Communication Templates

### Internal Notification (SEV-1/SEV-2)

> **SECURITY INCIDENT -- [SEVERITY]**
> A security incident has been declared at [TIME UTC].
> Incident Commander: [NAME]
> Incident channel: [LINK]
> Summary: [BRIEF DESCRIPTION]
> Current status: [INVESTIGATING / CONTAINED / RESOLVED]
> Next update: [TIME]

### Customer Notification (if data breach confirmed)

> **Security Notice from DonorLens**
>
> We are writing to inform you of a security incident that occurred on [DATE].
>
> **What happened:** [DESCRIPTION]
> **What data was involved:** [DESCRIPTION]
> **What we have done:** [ACTIONS TAKEN]
> **What you should do:** [RECOMMENDED ACTIONS]
>
> We take the security of your data seriously and have implemented additional safeguards to prevent similar incidents. If you have questions, contact us at [SECURITY EMAIL].

## 7. Regulatory Obligations

| Regulation | Notification Requirement |
|-----------|------------------------|
| GDPR (if applicable) | 72 hours to supervisory authority; without undue delay to affected individuals |
| US State Breach Laws | Varies by state; typically 30-60 days to affected individuals |
| PCI DSS (via Stripe) | Immediate notification to Stripe; follow their incident process |
| SOC 2 | Document incident and response; include in next audit period review |

## 8. Contact List

| Role | Contact | Backup |
|------|---------|--------|
| Incident Commander | [TBD] | [TBD] |
| Technical Lead | [TBD] | [TBD] |
| Executive Sponsor | [TBD] | [TBD] |
| Legal Counsel | [TBD] | -- |
| Supabase Support | https://supabase.com/support | -- |
| Stripe Support | https://support.stripe.com | -- |
| DigitalOcean Support | https://cloud.digitalocean.com/support | -- |

## 9. Testing and Maintenance

- **Tabletop exercise:** Conduct quarterly with the engineering team
- **Plan review:** Update this document quarterly or after any incident
- **Contact list verification:** Verify all contacts are current monthly
- **Backup restoration drill:** Automated weekly via `backup-validation.yml`; manual drill quarterly
