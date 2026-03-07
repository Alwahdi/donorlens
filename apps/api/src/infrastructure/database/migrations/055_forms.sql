-- =============================================
-- 055: Online Form Builder
-- =============================================

CREATE TABLE IF NOT EXISTS forms (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id),
  name              VARCHAR(255) NOT NULL,
  slug              VARCHAR(150) NOT NULL,
  description       TEXT,
  type              VARCHAR(30) NOT NULL DEFAULT 'donation'
                      CHECK (type IN ('donation', 'event_registration', 'contact')),
  status            VARCHAR(20) NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft', 'active', 'archived')),
  fields            JSONB NOT NULL DEFAULT '[]',
  settings          JSONB NOT NULL DEFAULT '{}',
  branding          JSONB NOT NULL DEFAULT '{}',
  campaign_id       UUID REFERENCES campaigns(id),
  event_id          UUID REFERENCES events(id),
  view_count        INT NOT NULL DEFAULT 0,
  submission_count  INT NOT NULL DEFAULT 0,
  created_by        UUID,
  updated_by        UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE (organization_id, slug)
);

CREATE INDEX idx_forms_org_status ON forms (organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_forms_slug ON forms (slug) WHERE deleted_at IS NULL;

CREATE TRIGGER forms_updated_at BEFORE UPDATE ON forms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS form_submissions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id               UUID NOT NULL REFERENCES forms(id),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  contact_id            UUID REFERENCES contacts(id),
  donation_id           UUID REFERENCES donations(id),
  attendee_id           UUID REFERENCES event_attendees(id),
  data                  JSONB NOT NULL DEFAULT '{}',
  payment_status        VARCHAR(20) DEFAULT 'none'
                          CHECK (payment_status IN ('none', 'pending', 'succeeded', 'failed')),
  amount_cents          INT,
  stripe_payment_intent_id VARCHAR(255),
  ip_address            INET,
  user_agent            TEXT,
  referrer              TEXT,
  utm_source            VARCHAR(255),
  utm_medium            VARCHAR(255),
  utm_campaign          VARCHAR(255),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_form_submissions_form ON form_submissions (form_id, created_at DESC);
CREATE INDEX idx_form_submissions_org ON form_submissions (organization_id, created_at DESC);
