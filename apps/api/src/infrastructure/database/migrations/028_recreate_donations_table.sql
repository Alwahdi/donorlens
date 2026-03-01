-- Migration: Recreate donations table with proper relationships
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DROP TABLE IF EXISTS donations CASCADE;

CREATE TABLE donations (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Relationships
  contact_id      UUID          REFERENCES contacts(id) ON DELETE SET NULL,
  campaign_id     UUID          REFERENCES campaigns(id) ON DELETE SET NULL,

  -- Financial Details
  amount          NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  currency        VARCHAR(3)    NOT NULL DEFAULT 'USD',
  payment_method  VARCHAR(50)   NOT NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'completed'
                    CHECK (status IN ('completed', 'pending', 'failed', 'refunded')),

  -- Date & Metadata
  date            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  notes           TEXT,

  -- Recurring
  is_recurring    BOOLEAN       NOT NULL DEFAULT FALSE,
  recurring_frequency VARCHAR(20),

  -- Stripe / External IDs
  stripe_payment_intent_id VARCHAR(255),

  -- Receipting
  receipt_number  VARCHAR(50),

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id)
);

-- Indexes
CREATE INDEX idx_donations_organization_id ON donations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_donations_contact_id      ON donations(contact_id)      WHERE deleted_at IS NULL;
CREATE INDEX idx_donations_campaign_id     ON donations(campaign_id)     WHERE deleted_at IS NULL;
CREATE INDEX idx_donations_date            ON donations(date DESC)       WHERE deleted_at IS NULL;
CREATE INDEX idx_donations_status          ON donations(status)          WHERE deleted_at IS NULL;

-- Auto-update updated_at
DROP TRIGGER IF EXISTS donations_updated_at_trigger ON donations;
CREATE TRIGGER donations_updated_at_trigger
  BEFORE UPDATE ON donations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ── Reporting Materialized Views ────────────────────────────────────────────

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_donor_ytd AS
SELECT
  d.organization_id,
  d.contact_id,
  c.first_name,
  c.last_name,
  c.email,
  c.donor_status,
  EXTRACT(YEAR FROM d.date)::INTEGER                AS fiscal_year,
  COUNT(d.id)::INTEGER                              AS gift_count,
  SUM(d.amount)::NUMERIC                            AS total_given,
  MIN(d.amount)::NUMERIC                            AS min_gift,
  MAX(d.amount)::NUMERIC                            AS max_gift,
  AVG(d.amount)::NUMERIC                            AS avg_gift,
  MIN(d.date)                                       AS first_gift_date,
  MAX(d.date)                                       AS last_gift_date,
  COUNT(d.id) FILTER (WHERE d.is_recurring)::INTEGER AS recurring_gift_count
FROM donations d
JOIN contacts c ON c.id = d.contact_id
WHERE d.deleted_at IS NULL
  AND c.deleted_at IS NULL
  AND d.contact_id IS NOT NULL
GROUP BY d.organization_id, d.contact_id, c.first_name, c.last_name,
         c.email, c.donor_status, EXTRACT(YEAR FROM d.date);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_donor_ytd_pk
  ON mv_donor_ytd(organization_id, contact_id, fiscal_year);
CREATE INDEX IF NOT EXISTS idx_mv_donor_ytd_org_year
  ON mv_donor_ytd(organization_id, fiscal_year);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_lybunt AS
WITH current_year AS (SELECT EXTRACT(YEAR FROM NOW())::INTEGER AS yr),
     last_year_donors AS (
       SELECT DISTINCT organization_id, contact_id
       FROM mv_donor_ytd, current_year
       WHERE fiscal_year = yr - 1
     ),
     this_year_donors AS (
       SELECT DISTINCT organization_id, contact_id
       FROM mv_donor_ytd, current_year
       WHERE fiscal_year = yr
     )
SELECT
  l.organization_id,
  l.contact_id,
  ytd.first_name,
  ytd.last_name,
  ytd.email,
  ytd.donor_status,
  ytd.total_given  AS last_year_total,
  ytd.gift_count   AS last_year_gifts,
  ytd.last_gift_date,
  (SELECT yr - 1 FROM current_year)::INTEGER AS lybunt_year
FROM last_year_donors l
JOIN mv_donor_ytd ytd
  ON ytd.organization_id = l.organization_id
  AND ytd.contact_id = l.contact_id
  AND ytd.fiscal_year = (SELECT yr - 1 FROM current_year)
WHERE NOT EXISTS (
  SELECT 1 FROM this_year_donors t
  WHERE t.organization_id = l.organization_id
    AND t.contact_id = l.contact_id
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_lybunt_pk
  ON mv_lybunt(organization_id, contact_id);
CREATE INDEX IF NOT EXISTS idx_mv_lybunt_org
  ON mv_lybunt(organization_id);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_sybunt AS
WITH current_year AS (SELECT EXTRACT(YEAR FROM NOW())::INTEGER AS yr),
     ever_donors AS (
       SELECT DISTINCT organization_id, contact_id
       FROM mv_donor_ytd
     ),
     this_year_donors AS (
       SELECT DISTINCT organization_id, contact_id
       FROM mv_donor_ytd, current_year
       WHERE fiscal_year = yr
     )
SELECT
  e.organization_id,
  e.contact_id,
  c.first_name,
  c.last_name,
  c.email,
  c.donor_status,
  COALESCE(c.total_given, 0)::NUMERIC               AS lifetime_total,
  COALESCE(c.total_gifts, 0)::INTEGER               AS lifetime_gifts,
  c.last_gift_date,
  (EXTRACT(YEAR FROM NOW()) - EXTRACT(YEAR FROM c.last_gift_date))::INTEGER AS years_lapsed
FROM ever_donors e
JOIN contacts c ON c.id = e.contact_id AND c.organization_id = e.organization_id
WHERE c.deleted_at IS NULL
  AND c.last_gift_date IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM this_year_donors t
    WHERE t.organization_id = e.organization_id
      AND t.contact_id = e.contact_id
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_sybunt_pk
  ON mv_sybunt(organization_id, contact_id);
CREATE INDEX IF NOT EXISTS idx_mv_sybunt_org
  ON mv_sybunt(organization_id);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_donor_retention AS
WITH yearly AS (
  SELECT organization_id, contact_id, fiscal_year
  FROM mv_donor_ytd
)
SELECT
  a.organization_id,
  a.fiscal_year::INTEGER                                   AS cohort_year,
  COUNT(DISTINCT a.contact_id)::INTEGER                    AS cohort_size,
  COUNT(DISTINCT b.contact_id)::INTEGER                    AS retained_donors,
  ROUND(
    COUNT(DISTINCT b.contact_id)::NUMERIC /
    NULLIF(COUNT(DISTINCT a.contact_id), 0) * 100, 2
  )::NUMERIC                                               AS retention_rate_pct,
  (COUNT(DISTINCT a.contact_id) -
    COUNT(DISTINCT b.contact_id))::INTEGER                 AS lapsed_donors
FROM yearly a
LEFT JOIN yearly b
  ON b.organization_id = a.organization_id
  AND b.contact_id = a.contact_id
  AND b.fiscal_year = a.fiscal_year + 1
GROUP BY a.organization_id, a.fiscal_year;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_retention_pk
  ON mv_donor_retention(organization_id, cohort_year);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_campaign_roi AS
SELECT
  c.organization_id,
  c.id                                          AS campaign_id,
  c.name                                        AS campaign_name,
  c.type                                        AS campaign_type,
  c.goal_amount,
  c.start_date,
  c.end_date,
  c.status,
  COUNT(DISTINCT d.id)::INTEGER                 AS total_gifts,
  COUNT(DISTINCT d.contact_id)::INTEGER         AS unique_donors,
  COALESCE(SUM(d.amount), 0)::NUMERIC           AS total_raised,
  COALESCE(AVG(d.amount), 0)::NUMERIC           AS avg_gift,
  COALESCE(MAX(d.amount), 0)::NUMERIC           AS largest_gift,
  CASE
    WHEN c.goal_amount > 0
    THEN ROUND(COALESCE(SUM(d.amount), 0) / c.goal_amount * 100, 2)
    ELSE NULL
  END::NUMERIC                                  AS goal_pct,
  COUNT(DISTINCT ea.id)::INTEGER                AS event_attendees,
  COALESCE(SUM(pr.platform_fee_cents), 0)::NUMERIC / 100.0 AS platform_fees_usd
FROM campaigns c
LEFT JOIN donations d
  ON d.campaign_id = c.id AND d.deleted_at IS NULL
LEFT JOIN events ev
  ON ev.campaign_id = c.id AND ev.deleted_at IS NULL
LEFT JOIN event_attendees ea
  ON ea.event_id = ev.id
LEFT JOIN payment_records pr
  ON pr.reference_id = d.id AND pr.status = 'succeeded'
WHERE c.deleted_at IS NULL
GROUP BY c.organization_id, c.id, c.name, c.type,
         c.goal_amount, c.start_date, c.end_date, c.status;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_campaign_roi_pk
  ON mv_campaign_roi(organization_id, campaign_id);
CREATE INDEX IF NOT EXISTS idx_mv_campaign_roi_org
  ON mv_campaign_roi(organization_id);

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_giving_frequency AS
SELECT
  organization_id,
  contact_id,
  COUNT(DISTINCT fiscal_year)::INTEGER           AS years_active,
  SUM(gift_count)::INTEGER                       AS total_gifts_ever,
  SUM(total_given)::NUMERIC                      AS lifetime_value,
  MAX(last_gift_date)                            AS most_recent_gift,
  (NOW()::DATE - MAX(last_gift_date)::DATE)::INTEGER AS days_since_last_gift,
  CASE
    WHEN COUNT(DISTINCT fiscal_year) >= 5        THEN 'major'
    WHEN COUNT(DISTINCT fiscal_year) >= 3        THEN 'loyal'
    WHEN COUNT(DISTINCT fiscal_year) = 2         THEN 'multi_year'
    WHEN COUNT(DISTINCT fiscal_year) = 1         THEN 'new'
    ELSE 'lapsed'
  END                                            AS donor_segment,
  CASE
    WHEN SUM(total_given) >= 10000               THEN 'major_donor'
    WHEN SUM(total_given) >= 1000                THEN 'mid_level'
    WHEN SUM(total_given) >= 250                 THEN 'regular'
    ELSE 'small'
  END                                            AS giving_level
FROM mv_donor_ytd
GROUP BY organization_id, contact_id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_giving_freq_pk
  ON mv_giving_frequency(organization_id, contact_id);
CREATE INDEX IF NOT EXISTS idx_mv_giving_freq_org_segment
  ON mv_giving_frequency(organization_id, donor_segment);
CREATE INDEX IF NOT EXISTS idx_mv_giving_freq_org_level
  ON mv_giving_frequency(organization_id, giving_level);

CREATE OR REPLACE FUNCTION refresh_reporting_views()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_donor_ytd;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_lybunt;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_sybunt;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_campaign_roi;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_donor_retention;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_giving_frequency;
END; $$;
