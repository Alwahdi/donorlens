CREATE TABLE IF NOT EXISTS dead_letter_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  error_message TEXT NOT NULL,
  error_stack TEXT,
  attempts INTEGER NOT NULL DEFAULT 1,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  next_retry_at TIMESTAMPTZ,
  organization_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dead_letter_events
  ADD CONSTRAINT dle_status_check CHECK (status IN ('pending', 'retrying', 'permanently_failed'));

CREATE INDEX idx_dle_status ON dead_letter_events(status) WHERE status != 'permanently_failed';
CREATE INDEX idx_dle_next_retry ON dead_letter_events(next_retry_at) WHERE status = 'pending' OR status = 'retrying';
