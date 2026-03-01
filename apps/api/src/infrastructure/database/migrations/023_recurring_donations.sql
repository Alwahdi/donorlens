-- Migration: 023_recurring_donations
-- Adds recurring donation support and populates donor info on donations

ALTER TABLE donations
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS recurring_frequency VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS donor_email VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS donor_name VARCHAR(255) NULL;

CREATE INDEX IF NOT EXISTS idx_donations_stripe_subscription_id
  ON donations (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;
