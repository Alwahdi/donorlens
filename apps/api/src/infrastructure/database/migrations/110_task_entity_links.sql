ALTER TABLE tasks ADD COLUMN campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN event_id UUID REFERENCES events(id) ON DELETE SET NULL;

CREATE INDEX idx_tasks_campaign ON tasks(campaign_id) WHERE campaign_id IS NOT NULL;
CREATE INDEX idx_tasks_event ON tasks(event_id) WHERE event_id IS NOT NULL;
