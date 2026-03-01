-- Migration: 029_donations_recurring_columns
-- Re-adds recurring donation columns that were lost when 028 dropped and recreated the donations table.
-- Also adds donor_email/donor_name for anonymous/public donations.

ALTER TABLE donations
  ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS donor_email VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS donor_name VARCHAR(255) NULL;

CREATE INDEX IF NOT EXISTS idx_donations_stripe_subscription_id
  ON donations (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;
