-- Tour System: enterprise product tour with AI-powered guidance
-- Tracks per-user tour progress, analytics events, and checklist completion

-- Tour progress: per-user per-org per-track state
CREATE TABLE IF NOT EXISTS tour_progress (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  track       TEXT NOT NULL DEFAULT 'getting-started',
  current_step INT NOT NULL DEFAULT 0,
  completed_steps JSONB NOT NULL DEFAULT '[]',
  skipped_steps JSONB NOT NULL DEFAULT '[]',
  status      TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed','dismissed')),
  ai_plan     JSONB DEFAULT NULL,  -- AI-generated personalized step order
  device      TEXT DEFAULT NULL,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id, track)
);

-- Tour analytics events: fine-grained engagement tracking
CREATE TABLE IF NOT EXISTS tour_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  track       TEXT NOT NULL,
  step_index  INT DEFAULT NULL,
  step_id     TEXT DEFAULT NULL,
  event_type  TEXT NOT NULL CHECK (event_type IN (
    'tour_started','step_viewed','step_completed','step_skipped',
    'tour_completed','tour_dismissed','tour_restarted',
    'hotspot_clicked','checklist_item_completed','ai_suggestion_accepted','ai_suggestion_dismissed'
  )),
  metadata    JSONB NOT NULL DEFAULT '{}',
  device      TEXT DEFAULT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Setup checklist: persistent org-level setup tracking (beyond tour)
CREATE TABLE IF NOT EXISTS setup_checklist (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  item_key    TEXT NOT NULL,
  completed   BOOLEAN NOT NULL DEFAULT false,
  completed_by TEXT DEFAULT NULL,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  metadata    JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, item_key)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tour_progress_user_org ON tour_progress(user_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_tour_events_org ON tour_events(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tour_events_user ON tour_events(user_id, track, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_setup_checklist_org ON setup_checklist(organization_id);
