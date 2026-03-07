-- 052: Add donation tiers to campaigns
-- When NULL, the campaign page falls back to the default preset amounts.
-- When set, it's a JSON array of tier objects with name, amount, description, emoji.

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS donation_tiers JSONB DEFAULT NULL;
