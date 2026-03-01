-- Contact Interactions table for activity/interaction tracking
CREATE TABLE IF NOT EXISTS contact_interactions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  contact_id      UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  type            VARCHAR(20) NOT NULL CHECK (type IN ('call','email','meeting','note','task')),
  subject         VARCHAR(255) NOT NULL,
  description     TEXT,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  follow_up_date  DATE,
  follow_up_note  VARCHAR(500),
  metadata        JSONB NOT NULL DEFAULT '{}',
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contact_interactions_contact_date ON contact_interactions(contact_id, occurred_at DESC);
CREATE INDEX idx_contact_interactions_org ON contact_interactions(organization_id);
CREATE INDEX idx_contact_interactions_follow_up ON contact_interactions(follow_up_date) WHERE follow_up_date IS NOT NULL;

-- updated_at trigger
CREATE OR REPLACE FUNCTION update_contact_interactions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_contact_interactions_updated_at
  BEFORE UPDATE ON contact_interactions
  FOR EACH ROW
  EXECUTE FUNCTION update_contact_interactions_updated_at();
