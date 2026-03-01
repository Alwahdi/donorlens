# 🔑 Complete API Keys & Environment Variables Guide

This document lists **ALL** the API keys and credentials you need for the DL v2 Clean platform.

---

## 📋 Quick Reference Table

| Service              | Required?                   | Cost                     | Setup URL                  |
| -------------------- | --------------------------- | ------------------------ | -------------------------- |
| **PostgreSQL**       | ✅ Required                 | Free (self-hosted)       | Local or Supabase          |
| **Supabase**         | ✅ Required                 | Free tier available      | https://supabase.com       |
| **JWT Secret**       | ✅ Required                 | Free (generate yourself) | `openssl rand -base64 32`  |
| **Stripe**           | ✅ Required (for donations) | Free test mode           | https://stripe.com         |
| **SendGrid**         | ✅ Required (for emails)    | Free tier (100/day)      | https://sendgrid.com       |
| **Redis**            | ⚠️ Recommended              | Free (self-hosted)       | Local or Upstash           |
| **WorkOS**           | ⚠️ Optional (SSO)           | Free tier available      | https://workos.com         |
| **PostHog**          | ⚠️ Optional (Analytics)     | Free tier available      | https://posthog.com        |
| **Sentry**           | ⚠️ Optional (Errors)        | Free tier available      | https://sentry.io          |
| **LaunchDarkly**     | ⚠️ Optional (Flags)         | Free tier available      | https://launchdarkly.com   |
| **Anthropic Claude** | ⚠️ Optional (AI)            | Pay-as-you-go            | https://anthropic.com      |
| **AWS KMS**          | ⚠️ Optional (Encryption)    | Pay-as-you-go            | https://aws.amazon.com/kms |
| **Twilio**           | ⚠️ Optional (SMS)           | Pay-as-you-go            | https://twilio.com         |

---

## 🎯 Setup Priority

### **Phase 1: Core Services (Required to Run)**

1. PostgreSQL Database
2. Supabase (Auth + Storage)
3. JWT Secret
4. Stripe (Payments)
5. SendGrid (Emails)

### **Phase 2: Production Essentials**

6. Redis (Caching + Sessions)
7. Sentry (Error tracking)
8. SSL Certificates

### **Phase 3: Advanced Features**

9. WorkOS (Enterprise SSO)
10. PostHog (Analytics)
11. LaunchDarkly (Feature flags)
12. Anthropic Claude (AI chatbot)

### **Phase 4: Enterprise (Optional)**

13. AWS KMS (Encryption)
14. AWS Secrets Manager
15. Twilio (SMS notifications)

---

## 📝 Detailed Setup Instructions

---

## 1. 🗄️ **PostgreSQL Database** [REQUIRED]

### Option A: Local PostgreSQL

```bash
# Install PostgreSQL
brew install postgresql@16  # macOS
sudo apt install postgresql # Ubuntu/WSL

# Start PostgreSQL
brew services start postgresql@16
sudo service postgresql start

# Create database
createdb dl_crm

# Connection string
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dl_crm
```

### Option B: Supabase (Includes PostgreSQL)

1. Go to https://supabase.com
2. Create a new project
3. Copy **Database URL** from Settings → Database
4. Use connection string with `?sslmode=require`

```env
DATABASE_URL=postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres?sslmode=require
```

---

## 2. 🔐 **Supabase** [REQUIRED]

**What it provides:** Authentication, Storage, Real-time subscriptions

### Setup:

1. Go to https://supabase.com → Create account
2. Create a new project
3. Go to **Settings → API**

Copy these values:

```env
SUPABASE_URL=https://[project-ref].supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_JWT_SECRET=your-super-secret-jwt-secret
```

### Where to find:

- **Project URL**: Settings → API → **Project URL**
- **Anon Key**: Settings → API → **Project API keys** → `anon` `public`
- **Service Role Key**: Settings → API → **Project API keys** → `service_role` (keep secret!)
- **JWT Secret**: Settings → API → **JWT Secret**

**Cost:** Free tier includes:

- 500MB database
- 1GB file storage
- 50,000 monthly active users

---

## 3. 🔑 **JWT Secret** [REQUIRED]

**What it's for:** Signing authentication tokens

### Generate:

```bash
# Generate a secure 32+ character secret
openssl rand -base64 32
```

```env
JWT_SECRET=Xk8vJ2mR9nT4wL6pQ1sN7hD3fG5bV8cZ
JWT_EXPIRES_IN=1h
JWT_ISSUER=dl-v2
JWT_AUDIENCE=dl-v2-api
```

**Important:**

- Must be **at least 32 characters**
- Use different secrets for dev/staging/prod
- **NEVER commit this to git**
- Rotate periodically in production

---

## 4. 💳 **Stripe** [REQUIRED for Donations]

**What it's for:** Payment processing, subscriptions

### Setup:

1. Go to https://stripe.com → Create account
2. Get API keys from **Developers → API keys**

**Test Mode Keys** (Development):

```env
STRIPE_SECRET_KEY=sk_test_51abc...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51abc...
```

**Live Mode Keys** (Production):

```env
STRIPE_SECRET_KEY=sk_live_51abc...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_51abc...
```

### Webhook Setup:

1. Go to **Developers → Webhooks**
2. Add endpoint: `https://your-domain.com/api/webhooks/stripe`
3. Select events: `checkout.session.completed`, `payment_intent.succeeded`, etc.
4. Copy webhook secret:

```env
STRIPE_WEBHOOK_SECRET=whsec_abc123...
```

**Cost:**

- Free to setup
- 2.9% + $0.30 per transaction

---

## 5. 📧 **SendGrid** [REQUIRED for Emails]

**What it's for:** Transactional emails (receipts, notifications, campaigns)

### Setup:

1. Go to https://sendgrid.com → Create account
2. Go to **Settings → API Keys**
3. Create API Key with **Full Access**

```env
SENDGRID_API_KEY=SG.abc123...
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
SENDGRID_FROM_NAME=Your Organization
```

**Cost:**

- Free: 100 emails/day
- Essentials: $19.95/mo for 50,000 emails

**Alternative:** Use SMTP instead:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

---

## 6. 🔴 **Redis** [RECOMMENDED]

**What it's for:** Caching, session storage, rate limiting

### Option A: Local Redis

```bash
# Install Redis
brew install redis  # macOS
sudo apt install redis # Ubuntu/WSL

# Start Redis
brew services start redis
sudo service redis-server start

# Connection string
REDIS_URL=redis://localhost:6379
```

### Option B: Upstash (Free Tier)

1. Go to https://upstash.com
2. Create Redis database
3. Copy connection string

```env
REDIS_URL=redis://default:[password]@[endpoint].upstash.io:6379
```

**Cost:**

- Free tier: 10,000 commands/day
- Pay-as-you-go: $0.2 per 100K commands

**Without Redis:** Falls back to PostgreSQL (slower, not recommended for production)

---

## 7. 🔒 **WorkOS** [OPTIONAL - Enterprise SSO]

**What it's for:** Google/Microsoft/SAML single sign-on

### Setup:

1. Go to https://workos.com → Create account
2. Create organization
3. Go to **API Keys**

```env
WORKOS_API_KEY=sk_test_abc123...
WORKOS_CLIENT_ID=client_abc123...
WORKOS_REDIRECT_URI=https://your-domain.com/api/auth/sso/callback
```

**Cost:**

- Free: Up to 3 organizations
- Pro: $49/mo per organization

---

## 8. 📊 **PostHog** [OPTIONAL - Analytics]

**What it's for:** Product analytics, session recording, feature flags

### Setup:

1. Go to https://posthog.com → Create account
2. Create project
3. Copy **Project API Key**

```env
NEXT_PUBLIC_POSTHOG_KEY=phc_abc123...
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
NEXT_PUBLIC_POSTHOG_ENABLED=true
```

**Cost:**

- Free: 1M events/month
- Pay-as-you-go after that

---

## 9. 🐛 **Sentry** [OPTIONAL - Error Tracking]

**What it's for:** Error monitoring, performance tracking

### Setup:

1. Go to https://sentry.io → Create account
2. Create project (Next.js + Node.js)
3. Copy **DSN**

```env
SENTRY_DSN=https://abc123@o123456.ingest.sentry.io/123456
SENTRY_ORG=your-org
SENTRY_PROJECT=dl-v2
```

**Cost:**

- Free: 5,000 errors/month
- Team: $26/mo for 50K errors

---

## 10. 🚩 **LaunchDarkly** [OPTIONAL - Feature Flags]

**What it's for:** Feature toggles, A/B testing, gradual rollouts

### Setup:

1. Go to https://launchdarkly.com → Create account
2. Create project
3. Copy **SDK Key** from **Account settings → Projects**

```env
NEXT_PUBLIC_LD_CLIENT_SIDE_ID=abc123...
LD_SDK_KEY=sdk-abc123... # Server-side
```

**Cost:**

- Free: 1,000 MAU
- Starter: $20/mo for 10,000 MAU

---

## 11. 🤖 **Anthropic Claude** [OPTIONAL - AI Features]

**What it's for:** AI chatbot (Donix assistant)

### Setup:

1. Go to https://console.anthropic.com → Create account
2. Go to **API Keys**
3. Create API key

```env
ANTHROPIC_API_KEY=sk-ant-api03-abc123...
ANTHROPIC_MODEL=claude-3-haiku-20240307
```

**Cost:**

- Pay-as-you-go
- Haiku: $0.25 per 1M input tokens, $1.25 per 1M output tokens

**Alternative:** Use free tier:

- Tier 0: Regex + NLP (no API needed)
- Tier 1: Groq (free) - Get key from https://groq.com

```env
GROQ_API_KEY=gsk_abc123...
```

---

## 12. 🔐 **AWS KMS** [OPTIONAL - Advanced Encryption]

**What it's for:** Hardware-based encryption key management

### Setup:

1. Create AWS account → https://aws.amazon.com
2. Go to **IAM → Users → Create user**
3. Attach policy: `AWSKeyManagementServicePowerUser`
4. Create access key

```env
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
AWS_KMS_KEY_ID=arn:aws:kms:us-east-1:123456789:key/abc-123
```

**Cost:**

- KMS: $1/month per key
- Encryption/decryption: $0.03 per 10,000 requests

---

## 13. 📱 **Twilio** [OPTIONAL - SMS]

**What it's for:** SMS notifications, text-to-donate

### Setup:

1. Go to https://twilio.com → Create account
2. Get phone number
3. Copy credentials from **Console**

```env
TWILIO_ACCOUNT_SID=ACabc123...
TWILIO_AUTH_TOKEN=abc123...
TWILIO_PHONE_NUMBER=+1234567890
```

**Cost:**

- Free trial: $15 credit
- SMS: $0.0079 per message

---

## 🔧 **Complete .env Files**

### Backend (.env)

See: `apps/api/.env.example`

### Frontend (.env.local)

See: `apps/web/.env.example`

---

## 🎯 Minimum Viable Setup (Free Tier)

To get started with **$0 cost**:

1. ✅ **PostgreSQL** - Local installation (free)
2. ✅ **Supabase** - Free tier (auth + storage)
3. ✅ **JWT Secret** - Generate yourself (free)
4. ✅ **Stripe** - Test mode (free)
5. ✅ **SendGrid** - Free tier (100 emails/day)
6. ⚠️ **Redis** - Optional but recommended (local = free)

**Total monthly cost: $0** ✨

---

## 💰 Production Setup (Recommended)

For **production deployment**:

1. **Supabase Pro** - $25/mo (reliable auth + DB)
2. **Redis (Upstash)** - ~$10/mo (performance)
3. **SendGrid Essentials** - $20/mo (professional emails)
4. **Sentry Team** - $26/mo (error monitoring)
5. **Stripe** - 2.9% + $0.30 per transaction

**Total base cost: ~$81/mo + transaction fees**

---

## 🔒 Security Best Practices

### ✅ DO:

- Use different secrets for dev/staging/prod
- Rotate secrets regularly (quarterly)
- Use environment-specific API keys
- Store secrets in AWS Secrets Manager or similar
- Use `.env.local` (never committed to git)
- Restrict API key permissions (principle of least privilege)

### ❌ DON'T:

- Commit secrets to git
- Share secrets in Slack/email
- Use production keys in development
- Hardcode secrets in code
- Reuse the same secret across services

---

## 🚀 Quick Start Commands

```bash
# Copy example files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# Generate JWT secret
openssl rand -base64 32

# Edit files
nano apps/api/.env
nano apps/web/.env.local

# Install dependencies
pnpm install

# Run migrations
pnpm --filter @dl/api-server db:migrate

# Start everything
pnpm dev
```

---

## 📞 Where to Get Help

- **Supabase:** https://supabase.com/docs
- **Stripe:** https://stripe.com/docs
- **SendGrid:** https://sendgrid.com/docs
- **WorkOS:** https://workos.com/docs
- **PostHog:** https://posthog.com/docs
- **Sentry:** https://docs.sentry.io

---

**Last Updated:** 2026-02-16
