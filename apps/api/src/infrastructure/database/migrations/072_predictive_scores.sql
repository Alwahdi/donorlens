CREATE TABLE IF NOT EXISTS donor_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL,
  churn_risk NUMERIC(5,4) NOT NULL DEFAULT 0,
  giving_capacity NUMERIC(12,2) NOT NULL DEFAULT 0,
  upgrade_likelihood NUMERIC(5,4) NOT NULL DEFAULT 0,
  optimal_contact_day INT CHECK (optimal_contact_day BETWEEN 0 AND 6),
  optimal_contact_hour INT CHECK (optimal_contact_hour BETWEEN 0 AND 23),
  score_factors JSONB NOT NULL DEFAULT '{}',
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, contact_id)
);
CREATE INDEX IF NOT EXISTS idx_donor_scores_org ON donor_scores(organization_id);
CREATE INDEX IF NOT EXISTS idx_donor_scores_churn ON donor_scores(organization_id, churn_risk DESC);
CREATE INDEX IF NOT EXISTS idx_donor_scores_capacity ON donor_scores(organization_id, giving_capacity DESC);

CREATE TABLE IF NOT EXISTS campaign_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL,
  predicted_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  success_probability NUMERIC(5,4) NOT NULL DEFAULT 0,
  pace_score NUMERIC(5,4) NOT NULL DEFAULT 0,
  risk_factors JSONB NOT NULL DEFAULT '[]',
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, campaign_id)
);
CREATE INDEX IF NOT EXISTS idx_campaign_predictions_org ON campaign_predictions(organization_id);
