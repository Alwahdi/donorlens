-- Track webhook processing failures for debugging
ALTER TABLE stripe_webhook_events
  ADD COLUMN IF NOT EXISTS processing_error TEXT,
  ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ;
