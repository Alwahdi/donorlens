-- Migration: Add raised_amount and donor_count columns to campaigns table
-- These were defined in the shared types but missing from the actual DB schema

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS raised_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS donor_count   INTEGER       NOT NULL DEFAULT 0;

-- Sync function: recalculates raised_amount and donor_count from donations
CREATE OR REPLACE FUNCTION sync_campaign_stats()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  target_campaign_id UUID;
BEGIN
  -- Determine which campaign_id to recalculate
  IF TG_OP = 'DELETE' THEN
    target_campaign_id := OLD.campaign_id;
  ELSIF TG_OP = 'UPDATE' THEN
    -- If campaign_id changed, update both old and new
    IF OLD.campaign_id IS DISTINCT FROM NEW.campaign_id THEN
      IF OLD.campaign_id IS NOT NULL THEN
        UPDATE campaigns SET
          raised_amount = COALESCE((
            SELECT SUM(amount) FROM donations
            WHERE campaign_id = OLD.campaign_id
              AND status = 'completed'
              AND deleted_at IS NULL
          ), 0),
          donor_count = COALESCE((
            SELECT COUNT(DISTINCT contact_id) FROM donations
            WHERE campaign_id = OLD.campaign_id
              AND status = 'completed'
              AND deleted_at IS NULL
              AND contact_id IS NOT NULL
          ), 0)
        WHERE id = OLD.campaign_id;
      END IF;
    END IF;
    target_campaign_id := NEW.campaign_id;
  ELSE
    target_campaign_id := NEW.campaign_id;
  END IF;

  -- Update the target campaign
  IF target_campaign_id IS NOT NULL THEN
    UPDATE campaigns SET
      raised_amount = COALESCE((
        SELECT SUM(amount) FROM donations
        WHERE campaign_id = target_campaign_id
          AND status = 'completed'
          AND deleted_at IS NULL
      ), 0),
      donor_count = COALESCE((
        SELECT COUNT(DISTINCT contact_id) FROM donations
        WHERE campaign_id = target_campaign_id
          AND status = 'completed'
          AND deleted_at IS NULL
          AND contact_id IS NOT NULL
      ), 0)
    WHERE id = target_campaign_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger on donations table
DROP TRIGGER IF EXISTS sync_campaign_stats_trigger ON donations;
CREATE TRIGGER sync_campaign_stats_trigger
  AFTER INSERT OR UPDATE OR DELETE ON donations
  FOR EACH ROW EXECUTE FUNCTION sync_campaign_stats();

-- Backfill existing data
UPDATE campaigns c SET
  raised_amount = COALESCE(sub.total, 0),
  donor_count = COALESCE(sub.donors, 0)
FROM (
  SELECT
    campaign_id,
    SUM(amount) AS total,
    COUNT(DISTINCT contact_id) AS donors
  FROM donations
  WHERE status = 'completed'
    AND deleted_at IS NULL
    AND campaign_id IS NOT NULL
  GROUP BY campaign_id
) sub
WHERE c.id = sub.campaign_id;
