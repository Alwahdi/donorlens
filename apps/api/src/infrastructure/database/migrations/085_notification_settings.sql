-- Migration: 085_notification_settings.sql
-- Description: Notification settings — quiet hours, frequency caps, digest, sound, desktop prefs

-- User notification settings (global per user per org)
CREATE TABLE IF NOT EXISTS notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sound_enabled BOOLEAN NOT NULL DEFAULT true,
  desktop_enabled BOOLEAN NOT NULL DEFAULT false,
  quiet_hours_enabled BOOLEAN NOT NULL DEFAULT false,
  quiet_start TIME DEFAULT '21:00',
  quiet_end TIME DEFAULT '08:00',
  digest_frequency VARCHAR(10) NOT NULL DEFAULT 'off' CHECK (digest_frequency IN ('off', 'daily', 'weekly')),
  frequency_cap_per_hour INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_settings_user ON notification_settings(user_id, organization_id);

-- Add read_at timestamp for analytics tracking
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- Add group_key for notification grouping/threading
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS group_key VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_notifications_group ON notifications(organization_id, group_key, created_at DESC)
  WHERE group_key IS NOT NULL;

-- Notification digest queue for batched email delivery
CREATE TABLE IF NOT EXISTS notification_digest_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  scheduled_for TIMESTAMPTZ NOT NULL,
  sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_digest_queue_pending ON notification_digest_queue(scheduled_for)
  WHERE sent = false;
CREATE INDEX IF NOT EXISTS idx_digest_queue_user ON notification_digest_queue(user_id, organization_id)
  WHERE sent = false;

-- Notification channel integrations (Slack, Teams, generic webhook)
CREATE TABLE IF NOT EXISTS notification_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('slack', 'teams', 'webhook')),
  name VARCHAR(100) NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  categories JSONB NOT NULL DEFAULT '[]',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_channels_org ON notification_channels(organization_id);

-- Channel delivery log
CREATE TABLE IF NOT EXISTS notification_channel_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES notification_channels(id) ON DELETE CASCADE,
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  response_code INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_channel_deliveries_channel ON notification_channel_deliveries(channel_id, created_at DESC);
