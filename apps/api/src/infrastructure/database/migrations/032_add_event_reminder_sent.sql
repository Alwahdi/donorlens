-- Add reminder_sent_at to events for scheduled 24h reminder emails
ALTER TABLE events ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
