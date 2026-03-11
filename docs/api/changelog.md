# API Changelog

All notable changes to the DonorLens API are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/). The API version tracks `APP_VERSION` from the server configuration.

---

## [2.0.0] - 2026-03-11

### Added
- Initial v2 API release
- Contacts/Donors CRUD with filtering and pagination
- Donations management with Stripe payment intents
- Campaigns with public pages and activity logs
- Events with tickets, attendees, check-in, and waitlists
- Stripe Connect onboarding and platform billing
- Organization onboarding and verification workflow
- Customizable dashboard layouts with drag-and-drop widgets
- AI analytics, content assist, and semantic search
- Donor segmentation and saved views
- Recurring donations with self-service donor portal
- Pledge management with public portal
- Matching gifts with employer matching
- Tax receipt generation (PDF)
- Form builder with public embeddable forms
- Webhook endpoint management with HMAC signing
- Bulk operations (import/export, mass updates)
- Email communications with SendGrid integration
- Workflow automation engine
- Audit logging
- SSO support
- Role-based access control with granular permissions
- OpenAPI 3.0 specification at `/docs`

### Security
- JWT authentication via Supabase (ES256)
- CSRF double-submit cookie protection
- Per-endpoint rate limiting (global, auth, MFA, password reset)
- Multi-tenant data isolation
- Organization verification gating for payment collection
