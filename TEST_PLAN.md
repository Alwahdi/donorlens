# DonorLens v2 — Comprehensive Test Plan

> 300+ routes, 90+ tables, 30 modules — every user journey, every edge case.

---

## Table of Contents

1. [Authentication & Session Management](#1-authentication--session-management)
2. [MFA (Multi-Factor Authentication)](#2-mfa-multi-factor-authentication)
3. [Onboarding & Verification](#3-onboarding--verification)
4. [Organization Management](#4-organization-management)
5. [RBAC & Permissions](#5-rbac--permissions)
6. [Contacts / Donors](#6-contacts--donors)
7. [Donations](#7-donations)
8. [Recurring Donations](#8-recurring-donations)
9. [Campaigns](#9-campaigns)
10. [Events](#10-events)
11. [Pledges](#11-pledges)
12. [Matching Gifts](#12-matching-gifts)
13. [Forms](#13-forms)
14. [Payments & Stripe](#14-payments--stripe)
15. [Offline Payments](#15-offline-payments)
16. [Tax Receipts](#16-tax-receipts)
17. [Communications & Email](#17-communications--email)
18. [Segments](#18-segments)
19. [Tasks](#19-tasks)
20. [Workflows / Automations](#20-workflows--automations)
21. [Reports](#21-reports)
22. [Import / Export](#22-import--export)
23. [Dashboard & Page Builder](#23-dashboard--page-builder)
24. [AI / Donix](#24-ai--donix)
25. [Notifications](#25-notifications)
26. [Insights](#26-insights)
27. [Activity Feed](#27-activity-feed)
28. [Branding](#28-branding)
29. [Support](#29-support)
30. [Admin Panel](#30-admin-panel)
31. [Billing & Subscriptions](#31-billing--subscriptions)
32. [App Updates](#32-app-updates)
33. [Public Pages](#33-public-pages)
34. [Security & Infrastructure](#34-security--infrastructure)
35. [Cross-Cutting Concerns](#35-cross-cutting-concerns)

---

## 1. Authentication & Session Management

### 1.1 Registration

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.1.1 | Register with valid email + password (8+ chars) | 201, user created, verification email sent | |
| 1.1.2 | Register with existing email | 409 Conflict | Case-insensitive: `User@X.com` vs `user@x.com` |
| 1.1.3 | Register with password < 8 chars | 422 validation error with field errors | Exactly 7 chars |
| 1.1.4 | Register with empty email | 422 | |
| 1.1.5 | Register with malformed email (`no-at-sign`) | 422 | `user@`, `@domain`, `user @domain.com` |
| 1.1.6 | Register with SQL injection in email | 422 or safe handling, no SQL executed | `'; DROP TABLE users;--` |
| 1.1.7 | Register with XSS in name field | Stored safely, rendered escaped | `<script>alert(1)</script>` |
| 1.1.8 | Register with unicode name | Success | `名前`, emoji in name |
| 1.1.9 | Register with extremely long email (255+ chars) | 422 | |
| 1.1.10 | Duplicate registration with same idempotency key | Returns same response, no duplicate user | |
| 1.1.11 | Rate limit: 6th registration from same IP in 15 min | 429 Too Many Requests | |

### 1.2 Login

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.2.1 | Login with valid credentials | 200, JWT in httpOnly cookie + response body | |
| 1.2.2 | Login with wrong password | 401 | Generic message, no "password incorrect" |
| 1.2.3 | Login with non-existent email | 401 | Same error as wrong password (no user enumeration) |
| 1.2.4 | Login with unverified email | 401 or 403 with "verify email" message | |
| 1.2.5 | Login with disabled/suspended account | 401/403 | |
| 1.2.6 | Brute force: 6th attempt in 15 min | 429 rate limited per IP:email combo | |
| 1.2.7 | Login sets httpOnly cookie with correct flags | `Secure` (prod), `SameSite=Lax`, `HttpOnly` | |
| 1.2.8 | Login from IP address deployment | No `Domain` on cookie | |
| 1.2.9 | Concurrent logins from multiple devices | All sessions valid | |
| 1.2.10 | Login after password reset | Old password fails, new works | |

### 1.3 Token Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.3.1 | Access protected route with valid token | 200 | |
| 1.3.2 | Access protected route with expired token | 401 | Token expired 1 second ago (clock tolerance 30s) |
| 1.3.3 | Access protected route with no token | 401 | |
| 1.3.4 | Access protected route with malformed token | 401 | `Bearer not-a-jwt`, `Bearer ` (empty) |
| 1.3.5 | Refresh token before expiry | New token issued | |
| 1.3.6 | Refresh with expired refresh token | 401 | |
| 1.3.7 | Token from cookie takes precedence over header | Cookie `dl_access_token` used first | |
| 1.3.8 | ES256 (Supabase) token verification via JWKS | Valid token accepted | |
| 1.3.9 | HS256 token verification | Valid token accepted | |
| 1.3.10 | Token with tampered payload | 401 signature mismatch | |

### 1.4 Logout & Revocation

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.4.1 | Logout clears cookies and blocks token | Cookie cleared, token on blocklist | |
| 1.4.2 | Use token after logout | 401 (token blocked) | |
| 1.4.3 | Revoke all sessions | All tokens for user invalidated | |
| 1.4.4 | Use any old token after revoke-all | 401 (`iat` < revocation timestamp) | |
| 1.4.5 | Redis down during blocklist check | Token allowed (graceful degradation) | |
| 1.4.6 | Logout without auth token | 401 | |

### 1.5 Password Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.5.1 | Change password with correct current password | 200 | |
| 1.5.2 | Change password with wrong current password | 401/403 | |
| 1.5.3 | Change password to same password | Allowed or rejected (policy) | |
| 1.5.4 | Forgot password with valid email | 200, reset email sent | |
| 1.5.5 | Forgot password with non-existent email | 200 (no user enumeration) | |
| 1.5.6 | Forgot password rate limit: 4th request/hour | 429 | |
| 1.5.7 | Reset password with valid token | Password updated, old sessions revoked | |
| 1.5.8 | Reset password with expired/used token | 400/401 | |
| 1.5.9 | Reset password with token for different user | 401 | |

### 1.6 Email Verification

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.6.1 | Verify email with valid token | Email marked verified | |
| 1.6.2 | Verify with expired token | 400 | |
| 1.6.3 | Verify with already-verified email | Idempotent success or 409 | |
| 1.6.4 | Resend verification email | New token sent, old invalidated | |
| 1.6.5 | Validate email format endpoint | Returns valid/invalid | `+` aliases, subdomains |

### 1.7 `/me` Endpoint

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 1.7.1 | GET /me with valid token | Returns user + org + onboarding status | |
| 1.7.2 | Response includes `onboardingCompleted`, `verificationStatus`, `canCollectPayments` | All fields present | |
| 1.7.3 | `/me` with org context header | Returns org-specific role/permissions | |
| 1.7.4 | `/me` without org membership | Returns primary org or null | |

---

## 2. MFA (Multi-Factor Authentication)

### 2.1 MFA Setup

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 2.1.1 | Enable MFA: generate secret + QR code | Secret stored, QR URI returned | |
| 2.1.2 | Verify MFA with valid TOTP code | MFA enabled, recovery codes issued | |
| 2.1.3 | Verify MFA with wrong TOTP code | 401 | |
| 2.1.4 | Verify MFA with code from previous window | Rejected (period=30s) | |
| 2.1.5 | Re-enable MFA after disable | New secret generated | |

### 2.2 MFA Login Flow

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 2.2.1 | Login with MFA enabled: correct code | Full access token issued | |
| 2.2.2 | Login with MFA enabled: wrong code | 401, attempt counted | |
| 2.2.3 | MFA rate limit: 11th attempt in 15 min | 429 | |
| 2.2.4 | Login with recovery code | Access granted, code marked used | |
| 2.2.5 | Reuse same recovery code | 401 | |
| 2.2.6 | Use all recovery codes | Account locked or forced re-setup | |
| 2.2.7 | MFA grace period: access within grace window | Allowed without MFA | |
| 2.2.8 | MFA grace period expired | MFA required | |

### 2.3 MFA Administration

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 2.3.1 | Org admin enforces MFA for all members | Members see grace period | |
| 2.3.2 | Disable MFA for user (admin action) | Audit logged | |
| 2.3.3 | MFA enforcement audit trail | All actions logged with actor, IP, metadata | |

---

## 3. Onboarding & Verification

### 3.1 Onboarding Wizard

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 3.1.1 | GET /onboarding/status for new org | All steps incomplete, `is_complete=false` | |
| 3.1.2 | Save org profile (step 1) | Step timestamp set, draft data saved | |
| 3.1.3 | Save nonprofit details with valid EIN | Step completed | |
| 3.1.4 | Save nonprofit details with invalid EIN format | 422 | `12-345678` (wrong format) |
| 3.1.5 | Save address with all required fields | Step completed | |
| 3.1.6 | Save address with missing required fields | 422 | Missing city, state |
| 3.1.7 | Save leadership info (flat: title, firstName, lastName, email) | Step completed | |
| 3.1.8 | Save leadership with invalid email | 422 | |
| 3.1.9 | Submit for verification with all steps complete | 201, status → `pending` | |
| 3.1.10 | Submit for verification with incomplete steps | 400 | |
| 3.1.11 | Re-submit after rejection | Allowed, new verification record | |
| 3.1.12 | Access onboarding from already-verified org | Redirect or status shows complete | |
| 3.1.13 | Onboarding draft persistence across sessions | Draft data loaded on return | |
| 3.1.14 | Steps can be completed in any order | No strict ordering enforced | |

### 3.2 Verification Review (Admin)

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 3.2.1 | GET /admin/onboarding/queue | Lists pending orgs | Pagination |
| 3.2.2 | Approve verification | Org status → `verified`, `canCollectPayments=true` | |
| 3.2.3 | Reject verification with reason | Org status → `rejected`, reason stored | |
| 3.2.4 | Request more info | Status → `info_requested` | |
| 3.2.5 | Review history tracked | History JSONB array updated with reviewer, timestamp | |
| 3.2.6 | Non-admin attempts review | 403 | |

### 3.3 Onboarding Guard

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 3.3.1 | Unverified org navigates to dashboard | Redirected to `/onboarding` | |
| 3.3.2 | Verified org navigates to dashboard | Allowed | |
| 3.3.3 | Pending org sees `VerificationBanner` | Banner with status message | |
| 3.3.4 | Rejected org sees rejection reason | Banner with action to resubmit | |
| 3.3.5 | `requireVerifiedOrg` blocks donation creation for unverified org | 403 with help URL | |

---

## 4. Organization Management

### 4.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 4.1.1 | Create organization | 201, creator becomes owner | Requires idempotency key |
| 4.1.2 | Create org with duplicate slug | 409 Conflict | |
| 4.1.3 | Update organization name/email/settings | 200 | |
| 4.1.4 | Update org you don't own | 403 | |
| 4.1.5 | Delete org (soft delete) | `deleted_at` set, org inaccessible | |
| 4.1.6 | Access deleted org | 404 | |
| 4.1.7 | List orgs user belongs to | Only user's orgs returned | |
| 4.1.8 | Get org by ID (not member) | 403 | |

### 4.2 Member Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 4.2.1 | Invite member by email | Invitation sent | |
| 4.2.2 | Invite existing member | 409 | |
| 4.2.3 | Update member role (owner → admin) | Role updated | |
| 4.2.4 | Demote self from owner (last owner) | 400 — must have at least 1 owner | |
| 4.2.5 | Remove member | Membership deleted | |
| 4.2.6 | Remove self | Allowed (unless last owner) | |
| 4.2.7 | Non-admin tries to manage members | 403 | |
| 4.2.8 | List members | Returns all members with roles | |

### 4.3 Multi-Tenancy Isolation

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 4.3.1 | User in Org A cannot see Org B data | All queries scoped by `organization_id` | |
| 4.3.2 | Switch org context via `X-Organization-Id` header | Data changes to target org | |
| 4.3.3 | Switch to org user doesn't belong to | 403 | |
| 4.3.4 | JWT `org_id` claim overrides header | Higher priority | |
| 4.3.5 | User with no org gets primary org from DB | Falls back to first-joined org | |
| 4.3.6 | Cross-org data leak: contact ID from Org A used in Org B API | 404 (not found in org context) | |

---

## 5. RBAC & Permissions

### 5.1 Role Hierarchy

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 5.1.1 | OWNER has all 60+ permissions | Full access | |
| 5.1.2 | ADMIN has all except org:delete, user:delete | Verify each | |
| 5.1.3 | MEMBER can create contacts/campaigns/donations | Allowed | |
| 5.1.4 | MEMBER cannot delete events | 403 | |
| 5.1.5 | VIEWER has read-only access across all resources | No create/update/delete | |
| 5.1.6 | VIEWER attempts POST /contacts | 403 | |

### 5.2 Permission Enforcement

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 5.2.1 | `requirePermission('donation:create')` blocks VIEWER | 403 | |
| 5.2.2 | `requirePermission(['a', 'b'], 'any')` — user has 'a' | Allowed | |
| 5.2.3 | `requirePermission(['a', 'b'], 'all')` — user has only 'a' | 403 | |
| 5.2.4 | `requireOwnership(fn)` — user owns resource | Allowed | |
| 5.2.5 | `requireOwnership(fn)` — admin overrides ownership check | Allowed | |
| 5.2.6 | `requireOwnership(fn)` — user doesn't own resource | 403 | |
| 5.2.7 | No auth user hits `requirePermission` | 401 (not 403) | |

### 5.3 Platform Admin

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 5.3.1 | Platform admin accesses `/api/admin/*` | Allowed | |
| 5.3.2 | Non-platform-admin accesses `/api/admin/*` | 403 | |
| 5.3.3 | Platform admin cached in Redis (5 min TTL) | Second check hits cache | |
| 5.3.4 | Revoke admin: next request after cache expires is blocked | 403 after TTL | |
| 5.3.5 | Seed admins via `SEED_ADMIN_EMAILS` env | Admins created on startup | |

---

## 6. Contacts / Donors

### 6.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 6.1.1 | Create contact with firstName + email | 201 | Requires idempotency key |
| 6.1.2 | Create contact with no identifying fields | 422 (at least 1 of firstName/lastName/email required) | |
| 6.1.3 | Create contact with duplicate email in same org | 409 (UNIQUE constraint) | Case-insensitive: `A@b.com` vs `a@B.com` |
| 6.1.4 | Create contact with same email in different org | Allowed | |
| 6.1.5 | Update contact donor_status | 200 | Only `active/lapsed/prospect/inactive` — no `'new'` |
| 6.1.6 | Update with invalid donor_status `'new'` | 422 | |
| 6.1.7 | Delete contact (soft delete) | `deleted_at` set | |
| 6.1.8 | Deleted contact: duplicate email now allowed | New contact with same email succeeds (partial unique) | |
| 6.1.9 | Get contact includes `followUpCount` | Count of future follow-ups returned | |
| 6.1.10 | Tags stored as JSONB array | Create with `["major-donor", "board"]` | |
| 6.1.11 | Custom fields stored as JSONB object | Create with `{"preferred_name": "Bob"}` | |

### 6.2 Search & Filtering

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 6.2.1 | Full-text search on name + email | Matching contacts returned | `tsvector` search |
| 6.2.2 | Filter by donor_status | Only matching status returned | |
| 6.2.3 | Filter by tags | JSONB containment query | |
| 6.2.4 | Pagination: page=1, limit=10 | 10 results + meta.total | |
| 6.2.5 | Pagination: page beyond total | Empty array, `meta.totalPages` accurate | |
| 6.2.6 | Sort by last_gift_date DESC | Most recent donor first | |
| 6.2.7 | Search with SQL injection attempt | Safe handling | `'; DROP TABLE contacts;--` |
| 6.2.8 | Search with empty string | Returns all (or validation error) | |
| 6.2.9 | Search max length (200 chars) | 422 if exceeded | |

### 6.3 Interactions

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 6.3.1 | Create interaction (call/email/meeting/note) | 201 | |
| 6.3.2 | Create interaction with follow_up_date | Indexed for future queries | |
| 6.3.3 | List interactions for contact | Ordered by occurred_at DESC | |
| 6.3.4 | Delete interaction | Removed | |
| 6.3.5 | Create interaction for contact in different org | 404/403 | |
| 6.3.6 | Interaction with invalid type | 422 | Type not in `call/email/meeting/note/task` |

### 6.4 Donor Statistics

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 6.4.1 | `total_given` updates when donation created | Incremented | |
| 6.4.2 | `total_gifts` count increments | +1 per donation | |
| 6.4.3 | `last_gift_date` updates to most recent | Correct date | |
| 6.4.4 | Refunded donation: stats updated? | Depends on implementation | |
| 6.4.5 | Deleted donation: stats recalculated | total_given decremented | |

---

## 7. Donations

### 7.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 7.1.1 | Create donation with valid data | 201, requires verified org + idempotency key | |
| 7.1.2 | Create donation for unverified org | 403 (`requireVerifiedOrg`) | |
| 7.1.3 | Create donation with amount > $99,999,999 | 422 | |
| 7.1.4 | Create donation with amount = 0 | 422 | |
| 7.1.5 | Create donation with negative amount | 422 | |
| 7.1.6 | Create donation with invalid payment method | 422 | Only: `card/bank/cash/check/zelle/venmo/paypal/ach/stripe_card/stripe_ach` |
| 7.1.7 | Create recurring donation | `is_recurring=true`, `recurring_frequency` set | |
| 7.1.8 | Create donation linked to campaign | `campaign_id` set, campaign `raised_amount` updated | |
| 7.1.9 | Create donation linked to contact | `contact_id` set, donor stats updated | |
| 7.1.10 | Update donation amount | 200 | |
| 7.1.11 | Delete donation (soft delete) | `deleted_at` set | |
| 7.1.12 | Get donation by ID from wrong org | 404 | |
| 7.1.13 | Idempotency: same key returns same response | No duplicate donation | |

### 7.2 Filters & List

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 7.2.1 | Filter by campaign_id | Only campaign donations | |
| 7.2.2 | Filter by contact_id | Only contact's donations | |
| 7.2.3 | Filter by date range (from/to) | Within range | |
| 7.2.4 | Filter by minAmount / maxAmount | Amount bounds | |
| 7.2.5 | Filter by status | `pending/completed/failed/refunded` | |
| 7.2.6 | Combined filters | AND logic | |
| 7.2.7 | Pagination with sorting | Correct order across pages | |

### 7.3 Receipts

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 7.3.1 | Download receipt PDF | PDF binary response | |
| 7.3.2 | Resend receipt email | Email sent to donor | |
| 7.3.3 | Receipt for donation with no donor email | Error or skip | |
| 7.3.4 | Receipt PDF includes correct org branding | Logo, name, EIN | |

---

## 8. Recurring Donations

### 8.1 Subscription Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 8.1.1 | List recurring donations with status filter | Correct filtering | `active/past_due/paused/canceled` |
| 8.1.2 | Get metrics (MRR, churn, growth) | Calculated correctly | |
| 8.1.3 | Pause active subscription | Status → `paused`, `paused_at` set | |
| 8.1.4 | Pause already-paused subscription | Idempotent or 400 | |
| 8.1.5 | Resume paused subscription | Status → `active` | |
| 8.1.6 | Resume non-paused subscription | 400 | |
| 8.1.7 | Cancel subscription | Status → `canceled`, `canceled_at` set | |
| 8.1.8 | Cancel at period end | `cancel_at_period_end=true` | |
| 8.1.9 | Retry failed payment | Stripe retry triggered | |
| 8.1.10 | Retry on non-failed subscription | 400 | |
| 8.1.11 | Generate portal link | Token generated, URL returned | |
| 8.1.12 | Portal link expiration | Token expires after TTL | |

### 8.2 Dunning Flow

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 8.2.1 | First payment failure → `gentle_reminder` stage | Dunning event logged | |
| 8.2.2 | Second failure → `urgent` stage | Escalated | |
| 8.2.3 | Third failure → `final_notice` stage | Last chance | |
| 8.2.4 | Final failure → subscription canceled | Auto-cancel, dunning event logged | |
| 8.2.5 | Payment recovered during dunning | Dunning cleared, `payment_recovered` event | |
| 8.2.6 | Manual retry during dunning | Resets if successful | |

### 8.3 Donor Portal (Public)

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 8.3.1 | Access portal with valid token | Subscription details returned | |
| 8.3.2 | Access portal with expired token | 401/404 | |
| 8.3.3 | Access portal with invalid token | 404 | |
| 8.3.4 | Update donation amount via portal | Amount changed in Stripe | |
| 8.3.5 | Pause via portal | Subscription paused | |
| 8.3.6 | Resume via portal | Subscription resumed | |
| 8.3.7 | Cancel via portal | Subscription canceled | |
| 8.3.8 | Portal actions without auth (token-based) | No JWT needed | |

---

## 9. Campaigns

### 9.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 9.1.1 | Create campaign with all fields | 201 | Requires idempotency key |
| 9.1.2 | Create campaign with duplicate slug in same org | 409 | UNIQUE(org_id, slug) DEFERRABLE |
| 9.1.3 | Create campaign with same slug in different org | Allowed | |
| 9.1.4 | Slug validation: `my-campaign-2024` | Valid | |
| 9.1.5 | Slug with invalid chars `My Campaign!` | 422 (only `[a-z0-9-]`) | |
| 9.1.6 | Campaign with 8 donation tiers | Valid (max 8) | |
| 9.1.7 | Campaign with 9 donation tiers | 422 | |
| 9.1.8 | Update campaign status: draft → active | Allowed | |
| 9.1.9 | Clone campaign | New campaign with `(Copy)` suffix | Requires idempotency key |
| 9.1.10 | Delete campaign (soft delete) | `deleted_at` set | |
| 9.1.11 | Delete campaign with linked donations | Donations get `campaign_id=NULL` (ON DELETE SET NULL) | |
| 9.1.12 | Campaign with goal_amount = 0 | Valid or 422? | |

### 9.2 Public Campaign

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 9.2.1 | Get public campaign by slug | Campaign data (no auth required) | |
| 9.2.2 | Get public campaign that doesn't exist | 404 | |
| 9.2.3 | Get public campaign that's in `draft` status | 404 (not published) | |
| 9.2.4 | Get recent donors for public campaign | List of recent donors | |
| 9.2.5 | Create donation intent on public campaign | Payment intent created | |
| 9.2.6 | Public campaign shows raised_amount and goal | Progress visible | |

### 9.3 Campaign Statistics

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 9.3.1 | `raised_amount` updates when donation completes | Accurate total | |
| 9.3.2 | `donor_count` increments for unique donors | No double-counting | |
| 9.3.3 | Campaign goal reached | Confetti trigger on frontend | |
| 9.3.4 | Materialized view `mv_campaign_roi` | Correct ROI calculation | |

---

## 10. Events

### 10.1 Event CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 10.1.1 | Create event with all fields | 201 | Requires idempotency key |
| 10.1.2 | Create virtual event | `is_virtual=true`, `virtual_url` set | |
| 10.1.3 | Create event with `start_date` after `end_date` | 422 | |
| 10.1.4 | Create event with past `start_date` | Allowed or warning? | |
| 10.1.5 | Update event status: draft → published | Allowed | |
| 10.1.6 | Delete event | Soft delete | |
| 10.1.7 | Get event with stats | Includes attendee count, ticket sales, revenue | |
| 10.1.8 | Event linked to campaign | `campaign_id` FK | |
| 10.1.9 | Duplicate event slug in same org | 409 | |

### 10.2 Tickets

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 10.2.1 | Create ticket for event | 201 | |
| 10.2.2 | Create ticket with price = 0 (free) | Allowed | |
| 10.2.3 | Create ticket with negative price | 422 (CHECK: price >= 0) | |
| 10.2.4 | Create ticket with duplicate name for same event | 409 (UNIQUE) | |
| 10.2.5 | Update ticket capacity | Updated | |
| 10.2.6 | `sold_count` cannot go negative | CHECK constraint | |
| 10.2.7 | Ticket sold_count exceeds capacity | Should be prevented | |

### 10.3 Attendees

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 10.3.1 | Register attendee with email | 201 | Requires idempotency key, UUID for ticket_id |
| 10.3.2 | Register duplicate email for same event | 409 (UNIQUE event_id + email) | |
| 10.3.3 | Register attendee beyond event capacity | 400 (capacity full) | |
| 10.3.4 | Check in attendee (PATCH) | Status → `checked_in`, `check_in_date` set | |
| 10.3.5 | Check in already checked-in attendee | Idempotent or 400 | |
| 10.3.6 | Cancel attendee (PATCH) | Status → `cancelled` | |
| 10.3.7 | Cancel already-cancelled attendee | Idempotent or 400 | |
| 10.3.8 | Check in cancelled attendee | 400 | |
| 10.3.9 | List attendees with status filter | Correct filtering | |
| 10.3.10 | Attendee linked to contact | `contact_id` FK | |

### 10.4 Invitations

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 10.4.1 | Send invitations to contacts | Invitations created, emails sent | Requires idempotency key |
| 10.4.2 | List invitations for event | All invitations returned | |
| 10.4.3 | Invitation stats | Sent, opened, responded counts | |
| 10.4.4 | Resend invitations | Re-sent, `sent_at` updated | |
| 10.4.5 | Public RSVP with valid token | Invitation details returned | |
| 10.4.6 | Submit RSVP response | Status updated, `responded_at` set | |
| 10.4.7 | RSVP with invalid token | 404 | |
| 10.4.8 | RSVP after already responded | Update or reject | |

### 10.5 Public Events

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 10.5.1 | Get public event by org slug + event slug | Event details returned | |
| 10.5.2 | Get public event tickets | Available tickets listed | |
| 10.5.3 | Create ticket payment intent | Stripe intent created | |
| 10.5.4 | Public event in draft status | 404 | |

---

## 11. Pledges

### 11.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 11.1.1 | Create pledge with schedule | 201, installments generated | |
| 11.1.2 | Create pledge with total_amount = 0 | 422 (CHECK: > 0) | |
| 11.1.3 | Create monthly pledge | Installments for each month | |
| 11.1.4 | Update pledge status: active → fulfilled | Allowed when `paid_amount >= total_amount` | |
| 11.1.5 | Delete pledge (soft delete) | `deleted_at` set | |
| 11.1.6 | Get pledge stats | Total pledged, fulfilled, overdue amounts | |
| 11.1.7 | Get pledge reports | Filtered by status, date range | |

### 11.2 Payments

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 11.2.1 | Record pledge payment | `paid_amount` incremented, installment marked paid | Requires idempotency key |
| 11.2.2 | Payment exceeds remaining balance | Overpayment handling | |
| 11.2.3 | Payment on fulfilled pledge | 400 | |
| 11.2.4 | Payment on cancelled pledge | 400 | |
| 11.2.5 | Installment overdue detection | Status → `overdue` when past due_date | |
| 11.2.6 | Reminder sent before due date | `reminder_sent=true`, `reminder_sent_at` set | |

---

## 12. Matching Gifts

### 12.1 Match Requests

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 12.1.1 | Create matching gift request | 201 | Requires idempotency key |
| 12.1.2 | Update match status: pending → submitted | Allowed | |
| 12.1.3 | Update status: submitted → approved | `approved_at` set | |
| 12.1.4 | Record match received | `received_amount` set, `matched_donation_id` linked | Requires idempotency key |
| 12.1.5 | Get matching gift stats | Total pending, submitted, received amounts | |
| 12.1.6 | Delete matching gift (soft delete) | `deleted_at` set | |
| 12.1.7 | Invalid status transition: received → pending | 422 | |

### 12.2 Companies

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 12.2.1 | List companies (admin) | All companies returned | |
| 12.2.2 | Create company with match config | `match_ratio`, `min/max_amount`, `annual_max` | |
| 12.2.3 | Update company | Updated | |
| 12.2.4 | Public company search (fuzzy) | Trigram search on name/domain | Partial match: "Micro" → "Microsoft" |
| 12.2.5 | Public get company by ID | Company details returned | |
| 12.2.6 | Search with empty query | Returns all or 422 | |

---

## 13. Forms

### 13.1 Form CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 13.1.1 | Create form (donation/event_registration/contact) | 201 | Requires idempotency key |
| 13.1.2 | Create form with duplicate slug in org | 409 | |
| 13.1.3 | Update form fields (JSONB array) | Updated | |
| 13.1.4 | Clone form | New form with copied fields | Requires idempotency key |
| 13.1.5 | Delete form (soft delete) | `deleted_at` set | |
| 13.1.6 | Get form analytics | `view_count`, `submission_count`, conversion rate | |
| 13.1.7 | List form submissions | Paginated list | |
| 13.1.8 | Get embed code | HTML/JS snippet returned | |
| 13.1.9 | Publish form: draft → active | Status updated | |
| 13.1.10 | Archive form: active → archived | Status updated | |

### 13.2 Public Form Submission

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 13.2.1 | Get public form by slug | Form fields + branding returned | |
| 13.2.2 | Track form view | `view_count` incremented | |
| 13.2.3 | Submit form with valid data | 201, contact/donation created | |
| 13.2.4 | Submit form with payment | Payment intent created, `payment_status=pending` | |
| 13.2.5 | Submit form with missing required fields | 422 | |
| 13.2.6 | Submit to archived/draft form | 404 | |
| 13.2.7 | UTM tracking captured | `utm_source`, `utm_medium`, `utm_campaign` stored | |
| 13.2.8 | IP address and user agent captured | Stored in submission | |
| 13.2.9 | Form submission creates linked contact | `contact_id` set if new email | |
| 13.2.10 | Form submission with existing contact email | Links to existing contact | |

---

## 14. Payments & Stripe

### 14.1 Stripe Connect

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 14.1.1 | Get Connect status (no account) | `connected: false` | |
| 14.1.2 | Create onboarding link | Stripe account created, onboarding URL returned | |
| 14.1.3 | Complete onboarding → webhook updates status | `charges_enabled=true`, `onboarding_complete=true` | |
| 14.1.4 | Partially completed onboarding | `details_submitted=false` | |
| 14.1.5 | Get Connect status (connected) | Full account details | |

### 14.2 Payment Intents

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 14.2.1 | Create donation intent | Payment intent with `application_fee_amount` (2.9%) | Requires verified org + idempotency key |
| 14.2.2 | Create donation intent: amount < $0.50 | 422 (Stripe minimum) | |
| 14.2.3 | Create donation intent: amount > $999M | 422 | |
| 14.2.4 | Create ticket intent | Payment intent for ticket purchase | |
| 14.2.5 | Platform fee calculation: $100 donation | Fee = $2.90 (2.9%) | |
| 14.2.6 | Donation intent for org without Stripe Connect | 400/403 | |

### 14.3 Refunds

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 14.3.1 | Full refund | Status → `refunded`, `refund_amount_cents` set | Requires verified org |
| 14.3.2 | Partial refund | Status → `partially_refunded` | |
| 14.3.3 | Refund more than original amount | 422/400 | |
| 14.3.4 | Refund already-refunded payment | 400 | |
| 14.3.5 | Refund with reason | Reason stored in Stripe | |

### 14.4 Stripe Webhooks

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 14.4.1 | Valid webhook signature | 200, event processed | |
| 14.4.2 | Invalid webhook signature | 400 | |
| 14.4.3 | Missing signature header | 400 | |
| 14.4.4 | Duplicate event (idempotency) | 200, no double processing | `stripe_webhook_events` check |
| 14.4.5 | `payment_intent.succeeded` | Payment record updated, receipt sent, donor stats updated | |
| 14.4.6 | `payment_intent.payment_failed` | Donation status → failed | |
| 14.4.7 | `invoice.payment_succeeded` (recurring) | New donation created, counters incremented | |
| 14.4.8 | `invoice.payment_failed` (recurring) | Dunning triggered | |
| 14.4.9 | `charge.refunded` | Donation status updated, refund event published | |
| 14.4.10 | `charge.dispute.created` | Dispute tracked | |
| 14.4.11 | `account.updated` | Stripe account capabilities synced | |
| 14.4.12 | `customer.subscription.deleted` | Subscription status → canceled | |
| 14.4.13 | Webhook handler error → returns 200 | Stripe won't retry (logged error) | |
| 14.4.14 | Raw body preserved for signature verification | Scoped content parser stores `req.rawBody` | |

### 14.5 Payment Records

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 14.5.1 | List payments with filters | Paginated, org-scoped | |
| 14.5.2 | Get payment by ID | Full details including Stripe IDs | |
| 14.5.3 | Cancel recurring payment | Stripe subscription cancelled | Requires verified org |

---

## 15. Offline Payments

### 15.1 Manual Donation Recording

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 15.1.1 | Record manual donation (cash/check/zelle/venmo/paypal) | 201 | Requires verified org |
| 15.1.2 | Record with unsupported payment method | 422 | |
| 15.1.3 | Record with amount = 0 | 422 | |
| 15.1.4 | Manual donation creates donation + payment record | Both records linked | |

### 15.2 Self-Report Flow (Public)

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 15.2.1 | Get public payment methods for campaign | Available offline methods | |
| 15.2.2 | Public self-report: submit offline donation | Report created with `review_status=pending` | |
| 15.2.3 | Self-report with amount > 0 | Valid | |
| 15.2.4 | Self-report for campaign without offline methods enabled | 400 | |

### 15.3 Review Flow

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 15.3.1 | List pending self-reports | Filtered by `review_status=pending` | |
| 15.3.2 | Get pending count | Correct count | |
| 15.3.3 | Confirm self-report | Donation record created, status → `confirmed` | |
| 15.3.4 | Reject self-report | Status → `rejected`, `review_notes` stored | |
| 15.3.5 | Review already-reviewed report | 400 | |

### 15.4 Payment Method Configuration

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 15.4.1 | Get payment method config | List of methods with enabled/disabled | |
| 15.4.2 | Enable/disable payment method | Updated | |
| 15.4.3 | Set check_payable_to and mail address | Stored | |
| 15.4.4 | Set sort_order for methods | Display order updated | |
| 15.4.5 | Duplicate method for same org | 409 (UNIQUE org_id + method) | |

---

## 16. Tax Receipts

### 16.1 Settings

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 16.1.1 | Get receipt settings | Current config returned | |
| 16.1.2 | Update header/footer/legal text | Saved | |
| 16.1.3 | Update receipt prefix and sequence | `receipt_prefix`, `next_sequence` updated | |
| 16.1.4 | Toggle include_ein, include_address, include_logo | Boolean toggles | |

### 16.2 Individual Receipts

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 16.2.1 | Generate receipt PDF for donation | PDF returned | |
| 16.2.2 | Send receipt email for donation | Email sent, log entry created | |
| 16.2.3 | Receipt for donation with no contact email | Error handling | |
| 16.2.4 | Receipt number auto-incrementing | `receipt_prefix + next_sequence` | |
| 16.2.5 | Re-generate receipt | New PDF with same receipt number | |

### 16.3 Year-End Receipts

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 16.3.1 | Preview year-end receipts for year | List of contacts + totals | |
| 16.3.2 | Generate year-end PDF for specific contact | PDF with all donations summarized | |
| 16.3.3 | Send year-end receipt | Email sent | |
| 16.3.4 | Batch generate year-end receipts | Batch job started, `batch_id` returned | |
| 16.3.5 | Get batch status | Progress tracking | |
| 16.3.6 | Year-end for contact with $0 donations | Skipped or empty receipt | |
| 16.3.7 | Year-end for future year | Empty or 422 | |
| 16.3.8 | Duplicate batch for same year | Allowed (new batch) or 409 | |

---

## 17. Communications & Email

### 17.1 Email Campaign CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.1.1 | Create email campaign | 201 | Requires idempotency key |
| 17.1.2 | Update campaign content (HTML/text) | Updated | |
| 17.1.3 | Delete campaign (soft delete) | `deleted_at` set | |
| 17.1.4 | Clone campaign | New campaign with copied content | |
| 17.1.5 | Save campaign as template | Template created from campaign | |
| 17.1.6 | Validate campaign before sending | Checks subject, content, segment | |
| 17.1.7 | Campaign with no subject | Validation fails | |
| 17.1.8 | Campaign with no segment | Validation fails | |

### 17.2 Sending

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.2.1 | Send campaign to segment | Status → `sending`, sends created for each contact | Requires idempotency key |
| 17.2.2 | Send test email | Single email sent, `is_test=true` | |
| 17.2.3 | Send to segment with suppressed contacts | Suppressed contacts skipped | |
| 17.2.4 | Send to segment with opted-out contacts | Opted-out contacts skipped | |
| 17.2.5 | Send already-sent campaign | 400 | |
| 17.2.6 | Schedule campaign for future | `scheduled_at` set, status → `scheduled` | |
| 17.2.7 | Cancel scheduled campaign | Status → `canceled` | |
| 17.2.8 | Campaign stats update after sending | `sent_count`, `recipient_count` accurate | |

### 17.3 A/B Testing

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.3.1 | Create A/B variant | Variant created with subject/content | |
| 17.3.2 | Set split percentages (must sum to 100) | Valid split | 50/50, 70/30 |
| 17.3.3 | Split percentages > 100 | 422 | |
| 17.3.4 | Send A/B test campaign | Each variant sent to split percentage | |
| 17.3.5 | Select winner by open_rate | `is_winner=true` set, remaining sent winner | |
| 17.3.6 | Select winner by click_rate | Correct winner selected | |
| 17.3.7 | Delete variant | Removed | |
| 17.3.8 | A/B test with 0 variants | Regular send | |
| 17.3.9 | Auto-select after `ab_test_duration_hours` | Timer triggers winner selection | |

### 17.4 Analytics & Tracking

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.4.1 | Get campaign stats | open_count, click_count, bounce_count, etc. | |
| 17.4.2 | Get aggregate analytics | Cross-campaign metrics | |
| 17.4.3 | Get campaign recipients | List with individual status | |
| 17.4.4 | Get contact communication history | All emails sent to contact | |

### 17.5 Suppression List

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.5.1 | Add email to suppression | Email suppressed | |
| 17.5.2 | Add duplicate email | 409 (UNIQUE org_id + email) | |
| 17.5.3 | Remove email from suppression | Email unsuppressed | |
| 17.5.4 | Bulk unsuppress | Multiple emails removed | |
| 17.5.5 | Get suppression stats | Count by reason | |
| 17.5.6 | Hard bounce auto-suppresses | Webhook → immediate suppression | |
| 17.5.7 | 3 soft bounces → auto-suppress | Bounce count tracked, suppressed at 3 | |
| 17.5.8 | Spam complaint → auto-suppress + opt-out | Contact opted out | |

### 17.6 Communication Preferences

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.6.1 | List opted-out contacts | All opted-out preferences | |
| 17.6.2 | Update contact preferences (opt in/out) | Updated | |
| 17.6.3 | Opt-out via unsubscribe link (webhook) | Contact opted out | |

### 17.7 Email Templates

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.7.1 | List templates (org + global) | Both returned | |
| 17.7.2 | Create custom template | 201 | Requires idempotency key |
| 17.7.3 | Update template | Updated | |
| 17.7.4 | Delete template | Removed | |
| 17.7.5 | Template with merge fields `{{donor_name}}` | Fields preserved | |
| 17.7.6 | Template categories filter | Filter by `general/newsletter/fundraising/etc` | |
| 17.7.7 | Template usage count tracking | `usage_count` increments when used | |

### 17.8 SendGrid Webhook

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 17.8.1 | Valid SendGrid signature | 200, events processed | |
| 17.8.2 | Invalid signature | 401 | |
| 17.8.3 | `delivered` event | Send status → `delivered` | |
| 17.8.4 | `open` event | `open_count` incremented, `opened_at` set | |
| 17.8.5 | `click` event | `click_count` incremented | |
| 17.8.6 | `bounce` event | Status → `bounced` | |
| 17.8.7 | `spamreport` event | Contact suppressed + opted out | |
| 17.8.8 | `unsubscribe` event | Contact opted out | |

---

## 18. Segments

### 18.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 18.1.1 | Create segment with rules (JSONB) | 201 | Requires idempotency key |
| 18.1.2 | Create static segment (is_dynamic=false) | Manual member management | |
| 18.1.3 | Create dynamic segment with conditions | Auto-computed members | |
| 18.1.4 | Update segment rules | Rules updated, recompute triggered | |
| 18.1.5 | Delete segment (soft delete) | `deleted_at` set | |
| 18.1.6 | Preview segment (without saving) | Matching contacts returned | |
| 18.1.7 | Get segment contacts | Paginated member list | |
| 18.1.8 | Refresh segment | `contact_count` recalculated, `last_computed_at` updated | |
| 18.1.9 | Segment source: `manual/ai/automation` | Correct source stored | |

### 18.2 Rules Engine

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 18.2.1 | Rule: `donor_status = 'active'` | Correct contacts matched | |
| 18.2.2 | Rule: `total_given > 1000` | Numeric comparison works | |
| 18.2.3 | Rule: `last_gift_date` within last 30 days | Date range works | |
| 18.2.4 | Combined AND rules | All conditions met | |
| 18.2.5 | Combined OR rules | Any condition met | |
| 18.2.6 | Nested rule groups | `{combinator: 'and', rules: [{combinator: 'or', rules: [...]}]}` | |
| 18.2.7 | Empty rules | All contacts or empty set | |
| 18.2.8 | Rule referencing non-existent field | 422 or ignored | |

---

## 19. Tasks

### 19.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 19.1.1 | Create task with title, due_date, priority | 201 | Requires idempotency key |
| 19.1.2 | Create task assigned to user | `assigned_to` set | |
| 19.1.3 | Create task linked to contact | `contact_id` set | |
| 19.1.4 | Update task status: open → in_progress | Updated | |
| 19.1.5 | Mark task complete (PATCH) | Status → `completed`, `completed_at` set | |
| 19.1.6 | Complete already-completed task | Idempotent or 400 | |
| 19.1.7 | Delete task | Removed | |
| 19.1.8 | List tasks with filters | By status, assignee, contact, priority | |
| 19.1.9 | List tasks for specific contact | `/api/contacts/:contactId/tasks` | |
| 19.1.10 | Task with past due_date | Shows as overdue | |
| 19.1.11 | Task priorities: low/medium/high/urgent | Correct sorting | |
| 19.1.12 | Task source: manual/ai/automation/system | Tracks origin | |
| 19.1.13 | Task tags array | Stored and queryable | |

---

## 20. Workflows / Automations

### 20.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 20.1.1 | Get workflow templates | Pre-built templates returned | |
| 20.1.2 | Create workflow from template | 201 | Requires idempotency key |
| 20.1.3 | Create custom workflow | Trigger + steps configured | |
| 20.1.4 | Update workflow steps | JSONB array updated | |
| 20.1.5 | Delete workflow (soft delete) | `deleted_at` set | |

### 20.2 Lifecycle

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 20.2.1 | Activate workflow: draft → active | Starts listening for triggers | |
| 20.2.2 | Pause workflow: active → paused | Stops processing, runs continue | |
| 20.2.3 | Activate paused workflow | Resumes | |
| 20.2.4 | Manually trigger workflow | Run created for specified contact | Requires idempotency key |
| 20.2.5 | Get workflow runs | List of executions with status | |
| 20.2.6 | Run completes all steps | Status → `completed`, `completed_at` set | |
| 20.2.7 | Run fails at step | Status → `failed`, `error_message` set | |
| 20.2.8 | Concurrent runs for same workflow | Handled correctly | |

### 20.3 Trigger Types

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 20.3.1 | Event trigger (donation created) | Workflow fires on matching event | |
| 20.3.2 | Schedule trigger (cron) | Fires at scheduled time | |
| 20.3.3 | Segment enter trigger | Fires when contact enters segment | |
| 20.3.4 | Manual trigger | Fires on API call | |
| 20.3.5 | Trigger config validation | Invalid cron → 422 | |

---

## 21. Reports

### 21.1 Report Execution

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 21.1.1 | Run report with parameters | 201, `status=pending` | Requires idempotency key |
| 21.1.2 | Get report run status | Status progression: pending → running → completed | |
| 21.1.3 | Get completed report results | `result_rows`, `result_summary` populated | |
| 21.1.4 | Failed report run | `status=failed`, `error_message` set | |
| 21.1.5 | List recent report runs | Paginated, ordered by created_at DESC | |
| 21.1.6 | Download export (CSV) | CSV file streamed | |
| 21.1.7 | Download export (Excel) | XLSX file returned | |
| 21.1.8 | Download export (PDF) | PDF generated | |
| 21.1.9 | Export expiration (7 days) | Expired exports return 404 | |
| 21.1.10 | Download count tracking | `download_count` incremented | |

### 21.2 Report Definitions

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 21.2.1 | Create saved report | 201 | Requires idempotency key |
| 21.2.2 | List saved reports | Paginated list | |
| 21.2.3 | Delete report definition | Removed | |
| 21.2.4 | Report with template flag | `is_template=true` | |

### 21.3 Schedules

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 21.3.1 | Create report schedule | Cron expression + recipients | Requires idempotency key |
| 21.3.2 | List active schedules | Active schedules with next_run_at | |
| 21.3.3 | Delete schedule | Deactivated | |
| 21.3.4 | Schedule with invalid cron expression | 422 | |
| 21.3.5 | Schedule fires at next_run_at | Report auto-generated, emailed to recipients | |
| 21.3.6 | Timezone handling | Report runs at correct local time | `America/New_York` default |

---

## 22. Import / Export

### 22.1 Import Flow

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 22.1.1 | Upload CSV file | Job created, preview returned | Multipart upload |
| 22.1.2 | Upload Excel file | Parsed and previewed | |
| 22.1.3 | Upload empty file | 422 | |
| 22.1.4 | Upload file with wrong extension | 422 | |
| 22.1.5 | Upload file > size limit | 413 or 422 | |
| 22.1.6 | Apply column mapping | Columns mapped to DB fields | |
| 22.1.7 | Execute import | Contacts/donations created | |
| 22.1.8 | Import progress tracking | Percentage updates | |
| 22.1.9 | Import with duplicate emails | Skipped or merged | |
| 22.1.10 | Import with invalid data rows | Errors collected, valid rows imported | |
| 22.1.11 | Download error report | CSV of failed rows with reasons | |
| 22.1.12 | Undo import | All imported records deleted | |
| 22.1.13 | Data quality analysis | Stats on completeness, duplicates | |
| 22.1.14 | Import history | Past imports with status | |

### 22.2 Mapping Templates

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 22.2.1 | List presets | Pre-configured mappings | |
| 22.2.2 | Create custom mapping template | Saved for reuse | Requires idempotency key |
| 22.2.3 | Update template | Updated | |
| 22.2.4 | Delete template | Removed | |
| 22.2.5 | Apply template to new import | Mapping auto-filled | |

### 22.3 Export

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 22.3.1 | Get export column schema | Available fields listed | |
| 22.3.2 | Export contacts as CSV | CSV streamed | |
| 22.3.3 | Export contacts as Excel | XLSX returned | |
| 22.3.4 | Export with column selection | Only selected columns | |
| 22.3.5 | Export with filters applied | Filtered data only | |
| 22.3.6 | Export empty dataset | Empty file or 404 | |

---

## 23. Dashboard & Page Builder

### 23.1 Dashboard Stats

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 23.1.1 | GET /dashboard/stats (no filters) | All-time stats | |
| 23.1.2 | GET /dashboard/stats with from/to params | Date-filtered stats | |
| 23.1.3 | Stats include donation totals, donor counts, campaign progress | All KPIs present | |
| 23.1.4 | Stats for org with no data | Zero values, no errors | |

### 23.2 Layout Persistence

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 23.2.1 | GET layout (first time) | Default layout returned | |
| 23.2.2 | PUT layout (save custom) | Widgets array saved | |
| 23.2.3 | POST layout/reset | Reset to default | |
| 23.2.4 | Layout scoped per user per org | User A and User B have different layouts | |
| 23.2.5 | Widget cap: 30 max | 422 if > 30 widgets | Server-validated via Zod |
| 23.2.6 | Auto-save (2s debounce) | Saves after edit inactivity | |
| 23.2.7 | LocalStorage fallback when API fails | Layout persists locally | |

### 23.3 Templates

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 23.3.1 | List dashboard templates | Saved templates returned | |
| 23.3.2 | Save current layout as template | Template created with name | |
| 23.3.3 | Apply template | Layout replaced with template widgets | |
| 23.3.4 | Delete template | Removed | |
| 23.3.5 | Template with duplicate name | 409 or overwrite | |

### 23.4 Widgets (15 Types)

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 23.4.1 | KPI widget renders metric + trend | Correct data | |
| 23.4.2 | Revenue trend chart | Line chart with date range | |
| 23.4.3 | Campaign performance grid | All campaigns with progress | |
| 23.4.4 | Recent donations list | Latest donations | |
| 23.4.5 | Quick actions widget | Buttons for common actions | |
| 23.4.6 | AI insights widget | Carousel of insights | |
| 23.4.7 | Donix briefing widget | AI-powered summary | |
| 23.4.8 | Event calendar mini widget | Calendar with indicators | |
| 23.4.9 | Donor segments pie chart | Segment breakdown | |
| 23.4.10 | Widget config panel | Settings per widget type | |
| 23.4.11 | Drag-and-drop reorder | Layout updates | |
| 23.4.12 | Add/remove widgets | Catalog → grid | |
| 23.4.13 | Undo/redo (context) | Reverts layout changes | |
| 23.4.14 | Responsive: 12-col desktop, 6-col tablet, 1-col mobile | Correct grid breakpoints | |
| 23.4.15 | Widget skeleton (loading state) | Pulse animation | |

---

## 24. AI / Donix

### 24.1 Chat

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 24.1.1 | Send chat message (non-streaming) | AI response with tool calls | |
| 24.1.2 | Send chat message (SSE streaming) | Streamed response | |
| 24.1.3 | Multi-round conversation | Context preserved | |
| 24.1.4 | Chat with tool usage | Tools called, results incorporated | |
| 24.1.5 | List conversations | User's conversation history | |
| 24.1.6 | Get conversation messages | Full message thread | |
| 24.1.7 | AI rate limit: 101st request/hour/org | 429 | |
| 24.1.8 | Chat without auth | 401 | |
| 24.1.9 | AI usage tracking | `ai_usage` table populated with tokens + cost | |

### 24.2 Streaming (SSE)

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 24.2.1 | SSE connection established | `text/event-stream` content type | |
| 24.2.2 | Tokens streamed incrementally | Progressive rendering | |
| 24.2.3 | Stream completes cleanly | `[DONE]` event | |
| 24.2.4 | Client disconnects mid-stream | Server cleans up gracefully | |
| 24.2.5 | CSRF exemption for streaming | `/api/ai/chat/stream` excluded from CSRF | |

---

## 25. Notifications

### 25.1 CRUD

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 25.1.1 | List notifications with filters | Paginated, ordered by created_at DESC | |
| 25.1.2 | Get unread count | Correct count | |
| 25.1.3 | Mark single notification as read | `read=true` | |
| 25.1.4 | Mark all notifications as read | All updated | |
| 25.1.5 | Delete notification | Removed | |
| 25.1.6 | Notification with action_url | Clickable link | |
| 25.1.7 | Expired notification (past expires_at) | Filtered out or hidden | |

### 25.2 Preferences

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 25.2.1 | Get notification preferences | Per-category in_app/email toggles | |
| 25.2.2 | Update preferences (disable email for category) | Updated | |
| 25.2.3 | Notification respects preferences | Disabled channel → no notification | |

---

## 26. Insights

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 26.1 | List insights with filters | Type, entity, read/unread filters | |
| 26.2 | Mark insight as read | `is_read=true` | |
| 26.3 | Dismiss insight | `is_dismissed=true` | |
| 26.4 | Generate insights | AI-powered analysis triggers | |
| 26.5 | Insight with entity reference | `entity_type + entity_id` linkable | |
| 26.6 | Insight severity levels | `info/warning/critical` | |
| 26.7 | Expired insights | Past `expires_at` filtered out | |
| 26.8 | Insight for different org | Not visible (org-scoped) | |

---

## 27. Activity Feed

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 27.1 | List activity logs | Paginated feed of all actions | |
| 27.2 | Filter by action type | create/update/delete/read | |
| 27.3 | Filter by resource type | contacts/donations/campaigns/events | |
| 27.4 | Filter by user | Specific user's actions | |
| 27.5 | Filter by date range | Within specified period | |
| 27.6 | Activity includes changes JSONB | `{old: {...}, new: {...}}` diff | |
| 27.7 | Activity scoped to organization | No cross-org leakage | |

---

## 28. Branding

### 28.1 Organization Branding

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 28.1.1 | Get org branding | Current branding config (colors, logo, fonts) | |
| 28.1.2 | Update branding (colors, logo, header style, button style, fonts) | Saved | |
| 28.1.3 | Reset branding to defaults | Default config applied | |
| 28.1.4 | Branding applied to public pages | Campaign/event pages use org branding | |

### 28.2 Entity-Level Branding Overrides

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 28.2.1 | Get campaign branding overrides | Campaign-specific overrides | |
| 28.2.2 | Set campaign branding overrides | Stored in `branding_overrides` JSONB | |
| 28.2.3 | Get event branding overrides | Event-specific overrides | |
| 28.2.4 | Set event branding overrides | Stored | |
| 28.2.5 | Override inherits from org branding | Missing fields fall back to org defaults | |
| 28.2.6 | Branding for non-existent entity | 404 | |

---

## 29. Support

### 29.1 User Tickets

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 29.1.1 | Create support ticket | Ticket created with status `open` | |
| 29.1.2 | List my tickets | Only user's tickets returned | |
| 29.1.3 | Get ticket with messages | Full thread returned | |
| 29.1.4 | Add message to ticket | Message appended | |
| 29.1.5 | Update ticket (change priority) | Updated | |
| 29.1.6 | Access another user's ticket | 403/404 | |

### 29.2 Live Chat

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 29.2.1 | Create chat session | Session created with status `waiting` | |
| 29.2.2 | Get or create existing session | Returns existing if active | |
| 29.2.3 | Send message in session | Message stored | |
| 29.2.4 | End chat session | Status → ended, `ended_at` set | |
| 29.2.5 | Send message after session ended | 400 | |
| 29.2.6 | List chat sessions | User's sessions | |

### 29.3 Admin Support

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 29.3.1 | Admin: list all tickets | Cross-org ticket queue | |
| 29.3.2 | Admin: reply to ticket | `is_admin_reply=true` | |
| 29.3.3 | Admin: update ticket status | Status changed | |
| 29.3.4 | Admin: list all chat sessions | Active sessions listed | |
| 29.3.5 | Admin: join chat session | Admin messages marked | |
| 29.3.6 | Admin: end chat session | Session closed | |
| 29.3.7 | Admin: get support stats | Open tickets, avg response time, etc. | |
| 29.3.8 | Non-admin access admin support routes | 403 | |

---

## 30. Admin Panel

### 30.1 Platform Statistics

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 30.1.1 | GET /admin/stats | Total orgs, users, donations, revenue | |
| 30.1.2 | GET /admin/revenue | MRR, ARR, churn metrics | |
| 30.1.3 | GET /admin/system/health | DB, Redis, service status | |

### 30.2 Organization Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 30.2.1 | List all organizations (cross-org) | Paginated, searchable | |
| 30.2.2 | Get org details (admin view) | Full org data including verification | |
| 30.2.3 | Suspend organization | Status → suspended, all access blocked | |
| 30.2.4 | Unsuspend organization | Access restored | |
| 30.2.5 | Edit organization (admin) | Admin can update any org | |
| 30.2.6 | Manage org members (admin) | Update roles, remove members | |

### 30.3 User Management

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 30.3.1 | List all users | Cross-org user list | |
| 30.3.2 | Disable user | User cannot login | |
| 30.3.3 | Enable user | Access restored | |
| 30.3.4 | Grant platform admin | User added to `platform_admins` | |
| 30.3.5 | Revoke platform admin | Removed from `platform_admins` | |
| 30.3.6 | Disable self (admin) | Should be prevented | |

### 30.4 Verification Queue

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 30.4.1 | List verifications | Pending verifications listed | |
| 30.4.2 | Review verification (approve/reject/request-info) | Status updated, history logged | |
| 30.4.3 | Review already-reviewed | Updated with new status | |

### 30.5 Cross-Org Data Access

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 30.5.1 | List all donations (cross-org) | Platform-wide donation list | |
| 30.5.2 | Get donation detail (any org) | Full details accessible | |
| 30.5.3 | List all events (cross-org) | Platform-wide event list | |
| 30.5.4 | List all contacts (cross-org) | Platform-wide contact list | |
| 30.5.5 | GET /admin/audit-logs | Platform audit trail | |

---

## 31. Billing & Subscriptions

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 31.1 | Get subscription info | Current plan, status, billing dates | |
| 31.2 | Create checkout session (upgrade) | Stripe checkout URL returned | |
| 31.3 | Create portal session | Stripe customer portal URL | |
| 31.4 | Subscription created via webhook | Plan → starter/growth/enterprise | |
| 31.5 | Subscription canceled via webhook | Status → canceled | |
| 31.6 | Subscription past_due via webhook | Status updated | |
| 31.7 | Trial period handling | `trial_ends_at` tracked | |
| 31.8 | Cancel at period end | `cancel_at_period_end=true` | |
| 31.9 | Plan: `free/starter/growth/enterprise` | Correct feature gates | |
| 31.10 | Org without subscription | Free plan defaults | |

---

## 32. App Updates

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 32.1 | GET /updates/latest | Most recent published update | |
| 32.2 | GET /updates | All published updates | |
| 32.3 | Admin: create update | 201 | |
| 32.4 | Admin: edit update | Updated | |
| 32.5 | Admin: delete update | Removed | |
| 32.6 | Non-admin access admin update routes | 403 | |
| 32.7 | Update status: draft vs published | Only published visible to users | |
| 32.8 | In-app update modal (frontend) | Shows on new version | |

---

## 33. Public Pages

### 33.1 Marketing

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 33.1.1 | Homepage loads without auth | 200 | |
| 33.1.2 | Features page | Static content | |
| 33.1.3 | Pricing page | Plan comparison | |
| 33.1.4 | Auth redirect: logged-in user → dashboard | Auto-redirect | |

### 33.2 Public Campaign

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 33.2.1 | `/c/[slug]` loads campaign | Campaign details + donation form | |
| 33.2.2 | Donation form submission | Payment intent created | |
| 33.2.3 | Recent donors feed | Live donor ticker | |
| 33.2.4 | Campaign branding applied | Org colors/logo shown | |
| 33.2.5 | Non-existent slug | 404 page | |
| 33.2.6 | Draft campaign slug | 404 (not published) | |

### 33.3 Public Event

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 33.3.1 | `/e/[orgSlug]/[eventSlug]` loads event | Event details + ticket options | |
| 33.3.2 | RSVP via `/rsvp/[token]` | Invitation details shown | |
| 33.3.3 | Submit RSVP response | Response recorded | |
| 33.3.4 | Ticket purchase flow | Payment → attendee registration | |

---

## 34. Security & Infrastructure

### 34.1 CSRF Protection

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.1.1 | POST request with matching CSRF cookie + header | Allowed | |
| 34.1.2 | POST request with missing CSRF header | 403 | |
| 34.1.3 | POST request with mismatched CSRF tokens | 403 | |
| 34.1.4 | GET request (no CSRF check) | Allowed | |
| 34.1.5 | Webhook endpoints exempt from CSRF | `/api/payments/webhook` works without CSRF | |
| 34.1.6 | Auth endpoints exempt from CSRF | Login/register work without CSRF | |
| 34.1.7 | Public endpoints exempt from CSRF | No CSRF for `/public/*` | |
| 34.1.8 | No auth cookie → CSRF check skipped | Bearer-only auth doesn't need CSRF | |
| 34.1.9 | AI streaming endpoint exempt | `/api/ai/chat/stream` no CSRF | |

### 34.2 Rate Limiting

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.2.1 | Global: 101st request/min from same IP | 429 with retryAfter | |
| 34.2.2 | Auth: 6th login attempt/15min per IP:email | 429 | |
| 34.2.3 | MFA: 11th attempt/15min | 429 | |
| 34.2.4 | Password reset: 4th request/hour | 429 | |
| 34.2.5 | AI: 101st request/hour per org | 429 | |
| 34.2.6 | Donations: 51st/hour per org | 429 | |
| 34.2.7 | Emails: 201st/hour per org | 429 | |
| 34.2.8 | 429 response includes `Retry-After` header | Header present | |

### 34.3 CORS

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.3.1 | Request from allowed origin | CORS headers present | |
| 34.3.2 | Request from disallowed origin | No CORS headers, browser blocks | |
| 34.3.3 | Preflight OPTIONS request | 204 with correct headers | |
| 34.3.4 | Credentials included | `Access-Control-Allow-Credentials: true` | |
| 34.3.5 | Custom headers allowed | `x-csrf-token`, `Idempotency-Key` in allow list | |

### 34.4 Security Headers

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.4.1 | CSP header present | Restricts sources | |
| 34.4.2 | HSTS header (HTTPS only) | `max-age=31536000; includeSubDomains; preload` | |
| 34.4.3 | X-Content-Type-Options: nosniff | Present | |
| 34.4.4 | X-Frame-Options | Present | |

### 34.5 Idempotency

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.5.1 | POST with Idempotency-Key header | Response cached | |
| 34.5.2 | Replay same key + same body | Same response returned | |
| 34.5.3 | Same key + different body | 409 or 422 (conflict) | |
| 34.5.4 | Missing Idempotency-Key on POST that requires it | 422 | |
| 34.5.5 | Key expiration (24 hours) | New request accepted after TTL | |
| 34.5.6 | Key scoped to organization | Same key in different org = different request | |

### 34.6 Input Validation

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.6.1 | SQL injection in query params | Safe (parameterized queries via Kysely) | `?search='; DROP TABLE contacts;--` |
| 34.6.2 | XSS in text fields | Stored safely, escaped on render | `<script>alert(1)</script>` |
| 34.6.3 | Zod validation failure | 422 with `fieldErrors` array | |
| 34.6.4 | Sort field injection | Whitelist-validated `createSortSchema(allowedFields)` | `?sort=;DROP TABLE` |
| 34.6.5 | Pagination: limit > 100 | 422 (max 100) | |
| 34.6.6 | Pagination: page = 0 or negative | 422 (min 1) | |
| 34.6.7 | UUID param validation | 422 for non-UUID IDs | `?id=not-a-uuid` |
| 34.6.8 | Request body > max size | 413 Payload Too Large | |

### 34.7 Error Handling

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.7.1 | Domain error returns correct status + code | Structured response | |
| 34.7.2 | Unexpected error returns 500 | Generic message, no stack trace | |
| 34.7.3 | Sentry captures unexpected errors | Error reported | |
| 34.7.4 | DB unique violation → 409 | `DuplicateError` mapped | |
| 34.7.5 | DB foreign key violation → 422 | `ForeignKeyError` mapped | |
| 34.7.6 | DB not-null violation → 422 | `ValidationError` mapped | |
| 34.7.7 | No PII in error responses | Email, names, IDs stripped | |

### 34.8 Health Checks

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.8.1 | GET /health/live | 200 (no I/O) | |
| 34.8.2 | GET /health/ready | 200 if DB + Redis OK | |
| 34.8.3 | GET /health/ready with DB down | 503 | |
| 34.8.4 | GET /health/ready with Redis down | 503 or degraded | |
| 34.8.5 | GET /metrics | Prometheus format | |
| 34.8.6 | Health endpoints bypass auth | No token needed | |

### 34.9 Audit Logging

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.9.1 | Create action → audit log entry | `action='create'`, changes recorded | |
| 34.9.2 | Update action → audit log with diff | `{old: {...}, new: {...}}` | |
| 34.9.3 | Delete action → audit log entry | `action='delete'` | |
| 34.9.4 | Audit log captures IP + user agent | Stored | |
| 34.9.5 | Audit log scoped to organization | No cross-org leakage | |
| 34.9.6 | Admin actions logged in `admin_audit_logs` | Separate table for platform admin | |
| 34.9.7 | AuditAction only accepts create/update/delete/read | No other values | |

### 34.10 Database Resilience

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 34.10.1 | Circuit breaker: 5 consecutive DB errors → degraded | Health check reports degraded | |
| 34.10.2 | DB pool exhaustion | Graceful queuing or 503 | |
| 34.10.3 | Graceful shutdown (30s timeout) | In-flight requests complete | |
| 34.10.4 | Request latency > 5s | Warning logged | |
| 34.10.5 | In-memory cache: 10,001 entries | FIFO eviction, no OOM | |

---

## 35. Cross-Cutting Concerns

### 35.1 Soft Delete Consistency

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.1.1 | Soft-deleted records excluded from list queries | Not returned | All entities |
| 35.1.2 | Soft-deleted record by ID | 404 | |
| 35.1.3 | Hard delete prevented by trigger | Trigger blocks actual DELETE | |
| 35.1.4 | Cascade on delete: campaign deleted → donations get null campaign_id | ON DELETE SET NULL | |
| 35.1.5 | Cascade on delete: contact deleted → attendees get null contact_id | ON DELETE SET NULL | |

### 35.2 Pagination Consistency

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.2.1 | All list endpoints return `meta.total` and `meta.totalPages` | Consistent format | |
| 35.2.2 | Page 1, limit 10 of 25 items | 10 items, total=25, totalPages=3 | |
| 35.2.3 | Last page with partial results | Correct item count | |
| 35.2.4 | Empty results | `data: [], meta: {total: 0, totalPages: 0}` | |

### 35.3 DELETE Request Format

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.3.1 | DELETE without Content-Type header | Success | |
| 35.3.2 | DELETE with `Content-Type: application/json` and empty body | Fastify rejects (known issue) | Must NOT send Content-Type on DELETE |

### 35.4 Concurrent Operations

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.4.1 | Two users update same contact simultaneously | Last write wins or conflict detected | |
| 35.4.2 | Concurrent ticket purchases for last available slot | Only one succeeds (sold_count constraint) | |
| 35.4.3 | Concurrent donation intents for same idempotency key | One processed, other returns cached | |
| 35.4.4 | Race condition: webhook + API update same record | Transaction isolation handles it | |

### 35.5 Data Integrity

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.5.1 | Contact deletion: linked donations preserved with null contact_id | FK SET NULL | |
| 35.5.2 | Campaign deletion: events get null campaign_id | FK SET NULL | |
| 35.5.3 | User deletion: tasks get null assigned_to | FK SET NULL | |
| 35.5.4 | Org deletion: cascades to all child records | Verify cascade depth | |
| 35.5.5 | Donation amount sum = campaign raised_amount | Consistency check | |
| 35.5.6 | Pledge paid_amount sum = installment paid amounts | Cross-table consistency | |
| 35.5.7 | Contact total_given matches actual donation sum | Materialized view agrees | |

### 35.6 Materialized Views

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.6.1 | `mv_donor_ytd` — YTD giving accurate | Matches donation queries | |
| 35.6.2 | `mv_lybunt` — Lapsed donors identified | Last year donors not this year | |
| 35.6.3 | `mv_sybunt` — Multi-year lapsed | Correctly identifies years lapsed | |
| 35.6.4 | `mv_campaign_roi` — ROI calculation | goal_pct, platform_fees accurate | |
| 35.6.5 | `mv_donor_retention` — Cohort analysis | Retention rate accurate | |
| 35.6.6 | `mv_giving_frequency` — Donor segments | Correct segment assignment | |
| 35.6.7 | View refresh after data changes | Views eventually consistent | |

### 35.7 Frontend Guards & Navigation

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.7.1 | Unauthenticated user → login page | Redirect | |
| 35.7.2 | Authenticated user → login page | Redirect to dashboard | |
| 35.7.3 | Unverified org → onboarding | `OnboardingGuard` redirect | |
| 35.7.4 | Non-admin → admin pages | `AdminGuard` redirect | |
| 35.7.5 | `PermissionGate` hides unauthorized UI elements | Buttons/links hidden | |
| 35.7.6 | Deep link to protected page → login → redirect back | Return URL preserved | |
| 35.7.7 | Session expired mid-use | Auto-redirect to login | |
| 35.7.8 | Token refresh happens transparently | User doesn't see interruption | |

### 35.8 Keyboard Shortcuts

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.8.1 | Cmd+K opens command palette | Sidebar opens | |
| 35.8.2 | Shortcuts dialog opens | All shortcuts listed | |
| 35.8.3 | Shortcuts don't fire in input fields | No interference | |

### 35.9 Mobile Responsiveness

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.9.1 | Dashboard grid: 1 column on mobile | Correct layout | |
| 35.9.2 | Navigation: bottom tab bar on mobile | Visible, navigable | |
| 35.9.3 | Sheets/drawers: full-screen on mobile | Touch-friendly | |
| 35.9.4 | Data tables: horizontal scroll on mobile | Scrollable | |
| 35.9.5 | Public campaign page: mobile-optimized | Donation form usable | |

### 35.10 Error States & Empty States

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.10.1 | New org with zero data: dashboard | Empty state components with CTAs | |
| 35.10.2 | Network error on API call | Toast notification with retry | |
| 35.10.3 | 500 error from API | User-friendly error message | |
| 35.10.4 | API timeout | Loading state → error state | |
| 35.10.5 | Optimistic update rollback on error | UI reverts to previous state | |

### 35.11 CamelCase Plugin Consistency

| # | Test Case | Expected | Edge Case |
|---|-----------|----------|-----------|
| 35.11.1 | DB results use camelCase keys | `organizationId`, not `organization_id` | CamelCasePlugin active |
| 35.11.2 | `.where()` clauses use snake_case strings | Plugin passes through string literals | |
| 35.11.3 | Tenant check handles both cases | `(record.organizationId ?? record.organization_id)` | |

---

## End-to-End User Journeys

### Journey 1: New Nonprofit Onboarding → First Donation

```
1. Register account (email + password)
2. Verify email
3. Login
4. Create organization
5. Complete onboarding wizard (5 steps)
6. Submit for verification
7. (Admin approves verification)
8. Connect Stripe account
9. Create first campaign
10. Share public campaign link
11. Public donor visits link
12. Donor makes first donation
13. Webhook processes payment
14. Donation appears in dashboard
15. Receipt auto-generated
16. Donor stats updated
17. Dashboard KPIs reflect new data
```

### Journey 2: Recurring Donor Lifecycle

```
1. Donor signs up for monthly giving on public campaign
2. First payment processed
3. Recurring subscription created
4. Monthly invoice succeeds (x3)
5. Payment fails → dunning stage 1 (gentle reminder)
6. Donor receives email
7. Donor updates card via portal link
8. Payment succeeds → dunning cleared
9. Donor pauses subscription via portal
10. Donor resumes subscription
11. Donor cancels subscription
12. Final period completes
13. Subscription marked canceled
```

### Journey 3: Event Management

```
1. Create event with details + venue
2. Create ticket tiers (VIP, General, Free)
3. Publish event
4. Send invitations to segment
5. Invitees receive email with RSVP link
6. Invitees RSVP via public page
7. Public visitors buy tickets (Stripe checkout)
8. Webhook processes ticket purchase
9. Attendees registered automatically
10. Day-of: staff checks in attendees
11. Real-time attendance tracking
12. Event completed → stats finalized
```

### Journey 4: Email Campaign with A/B Test

```
1. Create email campaign
2. Select template
3. Customize content with merge fields
4. Target segment of active donors
5. Create A/B variant (different subject line)
6. Set 50/50 split
7. Send test email to self
8. Launch campaign
9. Variants distributed to segment
10. SendGrid webhook: delivers, opens, clicks
11. After 24 hours: winner auto-selected
12. Remaining audience gets winner
13. View campaign analytics
14. Bounce/spam → contacts auto-suppressed
```

### Journey 5: Pledge-to-Payment Lifecycle

```
1. Create pledge for major donor ($120K annual)
2. Monthly installments auto-generated ($10K/month)
3. First installment reminder sent (7 days before due)
4. Staff records check payment against installment
5. Installment marked paid, pledge progress updated
6. Dashboard shows pledge fulfillment progress
7. Installment overdue → status changes
8. Year-end receipt generated with all pledge payments
```

### Journey 6: Import Contacts → Segment → Campaign

```
1. Upload CSV of 5,000 contacts
2. Map columns to DonorLens fields
3. Preview data quality analysis
4. Execute import
5. Review error report for failed rows
6. Create dynamic segment: total_given > $100 AND donor_status = 'active'
7. Preview segment members
8. Create email campaign targeting segment
9. Personalize with merge fields
10. Send campaign
11. Track results in communications analytics
```

### Journey 7: Matching Gift Flow

```
1. Donor makes $500 donation
2. Staff identifies employer as matching-eligible
3. Create matching gift request linked to donation
4. Search employer database (fuzzy match)
5. Submit match request to employer
6. Status: pending → submitted → approved
7. Employer sends match ($500)
8. Record match received
9. New donation created for match amount
10. Matching gift stats updated
```

### Journey 8: Multi-Role Organization

```
1. Owner creates org + completes onboarding
2. Owner invites Admin user
3. Admin invites Member user
4. Admin invites Viewer user
5. Viewer: can see all data, cannot create/edit
6. Member: creates contacts, donations, campaigns
7. Member: cannot delete events or manage workflows
8. Admin: manages members, settings, integrations
9. Owner: manages billing, deletes org resources
10. Owner: removes admin → admin loses access immediately
```

### Journey 9: Admin Platform Operations

```
1. Platform admin logs in (seeded via SEED_ADMIN_EMAILS)
2. Reviews verification queue
3. Approves nonprofit #1
4. Rejects nonprofit #2 with reason
5. Views platform-wide donation analytics
6. Investigates suspicious organization
7. Suspends organization → all members lose access
8. Views audit log for investigation
9. Grants another user platform admin access
10. Creates app update announcement
11. Monitors system health
```

### Journey 10: Support Ticket Lifecycle

```
1. User creates support ticket
2. Admin sees ticket in queue
3. Admin replies with solution
4. User replies with follow-up
5. Admin marks ticket resolved
6. User opens live chat
7. Admin joins chat session
8. Real-time message exchange
9. Admin ends session
10. Session archived with history
```

---

## Test Execution Strategy

### Priority Levels

| Priority | Category | Count |
|----------|----------|-------|
| P0 — Critical | Auth, Payments, Multi-tenancy isolation, Data integrity | ~80 |
| P1 — High | CRUD operations, Webhooks, Permissions, Onboarding | ~120 |
| P2 — Medium | Filters, Pagination, Email, Reports, Import/Export | ~100 |
| P3 — Low | UI states, Animations, Keyboard shortcuts, Branding | ~50 |

### Test Types Needed

| Type | Scope | Framework |
|------|-------|-----------|
| Unit | Service + repository logic | Vitest (existing: 215 tests) |
| Route (mocked) | HTTP layer, validation, auth | Vitest + Fastify inject (existing: 282 tests) |
| Integration (real DB) | Full stack with PostgreSQL + Redis | Vitest + Docker (existing: 183 tests) |
| Security | Auth bypass, injection, CSRF, rate limits | Vitest (existing: 162 tests) |
| E2E | Full user journeys (browser) | Playwright (recommended) |
| Load | Stress, spike, soak | k6 (existing scripts) |

### Total Test Cases in This Plan: ~650+
