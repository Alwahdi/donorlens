-- Add missing type column to campaigns table
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS type VARCHAR(50);
