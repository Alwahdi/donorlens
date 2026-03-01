-- Migration: 030_safe_donations_schema_align
-- Safely aligns the production donations table with the codebase schema (migration 028)
-- without dropping the table or losing data.
--
-- Column renames:
--   transaction_id → stripe_payment_intent_id
--   note → notes
--   donated_at → date
--   metadata → (kept, but no longer used by code)

-- 1. Rename columns (safe — preserves data)
-- ALTER TABLE donations RENAME COLUMN transaction_id TO stripe_payment_intent_id;
-- ALTER TABLE donations RENAME COLUMN note TO notes;
-- ALTER TABLE donations RENAME COLUMN donated_at TO date;

-- 2. Add NOT NULL + CHECK constraints to match migration 028
-- (only if they don't already exist)
ALTER TABLE donations ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE donations ALTER COLUMN currency SET NOT NULL;
ALTER TABLE donations ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE donations ALTER COLUMN payment_method SET NOT NULL;
ALTER TABLE donations ALTER COLUMN status SET NOT NULL;
ALTER TABLE donations ALTER COLUMN status SET DEFAULT 'completed';
ALTER TABLE donations ALTER COLUMN date SET NOT NULL;
ALTER TABLE donations ALTER COLUMN date SET DEFAULT NOW();
ALTER TABLE donations ALTER COLUMN is_recurring SET NOT NULL;
ALTER TABLE donations ALTER COLUMN is_recurring SET DEFAULT FALSE;
ALTER TABLE donations ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE donations ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE donations ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE donations ALTER COLUMN updated_at SET DEFAULT NOW();

-- 3. Add CHECK constraint for positive amounts (if not exists)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'donations_amount_check'
  ) THEN
    ALTER TABLE donations ADD CONSTRAINT donations_amount_check CHECK (amount > 0);
  END IF;
END $$;

-- 4. Add CHECK constraint for valid status
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'donations_status_check'
  ) THEN
    ALTER TABLE donations ADD CONSTRAINT donations_status_check
      CHECK (status IN ('completed', 'pending', 'failed', 'refunded'));
  END IF;
END $$;

-- 5. Add FK constraints if missing
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'donations_contact_id_fkey'
  ) THEN
    ALTER TABLE donations ADD CONSTRAINT donations_contact_id_fkey
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'donations_campaign_id_fkey'
  ) THEN
    ALTER TABLE donations ADD CONSTRAINT donations_campaign_id_fkey
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 6. Create indexes (IF NOT EXISTS)
CREATE INDEX IF NOT EXISTS idx_donations_organization_id ON donations(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_donations_contact_id ON donations(contact_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_donations_campaign_id ON donations(campaign_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_donations_date ON donations(date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status) WHERE deleted_at IS NULL;

-- 7. Ensure stripe_subscription_id, donor_email, donor_name exist (from migration 029)
ALTER TABLE donations ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255) NULL;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_email VARCHAR(255) NULL;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_name VARCHAR(255) NULL;

CREATE INDEX IF NOT EXISTS idx_donations_stripe_subscription_id
  ON donations (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

-- 8. Updated_at trigger
DROP TRIGGER IF EXISTS donations_updated_at_trigger ON donations;
CREATE TRIGGER donations_updated_at_trigger
  BEFORE UPDATE ON donations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
