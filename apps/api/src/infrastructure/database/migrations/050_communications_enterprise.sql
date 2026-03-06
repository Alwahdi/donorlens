-- ============================================================================
-- Communications Enterprise Upgrade
-- Campaign templates, A/B testing, scheduled sends, bounce management,
-- soft deletes, email validation, analytics
-- ============================================================================

-- ── 1. Soft Deletes on email_campaigns ────────────────────────────────────────
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failed_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS complaint_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivered_count INTEGER DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_email_campaigns_deleted
  ON email_campaigns(organization_id) WHERE deleted_at IS NULL;

-- ── 2. Campaign Templates ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT,
  category        TEXT NOT NULL DEFAULT 'general'
                  CHECK (category IN ('general','newsletter','announcement','fundraising','event','receipt','onboarding','follow-up')),
  subject         TEXT,
  html_content    TEXT NOT NULL,
  text_content    TEXT,
  preview_image   TEXT,
  is_global       BOOLEAN NOT NULL DEFAULT false,
  usage_count     INTEGER NOT NULL DEFAULT 0,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_templates_org
  ON email_templates(organization_id);
CREATE INDEX IF NOT EXISTS idx_email_templates_category
  ON email_templates(organization_id, category);

-- ── 3. A/B Testing ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_campaign_variants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id     UUID NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
  variant_label   TEXT NOT NULL DEFAULT 'A',
  subject         TEXT NOT NULL,
  html_content    TEXT NOT NULL,
  text_content    TEXT,
  preview_text    TEXT,
  split_percent   INTEGER NOT NULL DEFAULT 50 CHECK (split_percent BETWEEN 1 AND 100),
  is_winner       BOOLEAN NOT NULL DEFAULT false,
  sent_count      INTEGER NOT NULL DEFAULT 0,
  open_count      INTEGER NOT NULL DEFAULT 0,
  click_count     INTEGER NOT NULL DEFAULT 0,
  bounce_count    INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_variants_campaign
  ON email_campaign_variants(campaign_id);

-- Add variant_id to sends for A/B tracking
ALTER TABLE email_campaign_sends
  ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES email_campaign_variants(id);

-- Add A/B fields to campaigns
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS is_ab_test BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ab_test_winner_criteria TEXT DEFAULT 'open_rate'
    CHECK (ab_test_winner_criteria IN ('open_rate','click_rate')),
  ADD COLUMN IF NOT EXISTS ab_test_duration_hours INTEGER DEFAULT 24,
  ADD COLUMN IF NOT EXISTS ab_winner_selected_at TIMESTAMPTZ;

-- ── 4. Bounce / Suppression Management ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_suppression_list (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  reason          TEXT NOT NULL CHECK (reason IN ('hard_bounce','soft_bounce','spam_complaint','manual','unsubscribe')),
  bounce_count    INTEGER NOT NULL DEFAULT 1,
  source          TEXT,
  suppressed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ,
  UNIQUE (organization_id, email)
);

CREATE INDEX IF NOT EXISTS idx_suppression_org_email
  ON email_suppression_list(organization_id, email);

-- ── 5. Email Send Log (for test emails + audit) ─────────────────────────────
ALTER TABLE email_campaign_sends
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- ── 6. Scheduled Send Tracking ───────────────────────────────────────────────
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS schedule_timezone TEXT DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS cloned_from UUID REFERENCES email_campaigns(id);

-- ── 7. Template Usage Tracking on Campaigns ──────────────────────────────────
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES email_templates(id);

-- ── 8. Analytics Aggregation Helper ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_email_campaigns_org_status
  ON email_campaigns(organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_email_campaigns_org_sent_at
  ON email_campaigns(organization_id, sent_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_campaign_sends_status
  ON email_campaign_sends(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_suppression_reason
  ON email_suppression_list(organization_id, reason);
