-- ── Reporting Engine Tables ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS report_definitions (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id   UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name              VARCHAR(255)  NOT NULL,
  description       TEXT,
  report_type       VARCHAR(100)  NOT NULL,
  parameters        JSONB         NOT NULL DEFAULT '{}',
  is_template       BOOLEAN       NOT NULL DEFAULT FALSE,
  is_public         BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ,
  created_by        UUID          REFERENCES users(id),
  updated_by        UUID          REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_report_definitions_org
  ON report_definitions(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_report_definitions_type
  ON report_definitions(report_type) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS report_runs (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id   UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  definition_id     UUID          REFERENCES report_definitions(id) ON DELETE SET NULL,
  report_type       VARCHAR(100)  NOT NULL,
  parameters        JSONB         NOT NULL DEFAULT '{}',
  status            VARCHAR(20)   NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  result_rows       INTEGER,
  result_summary    JSONB,
  error_message     TEXT,
  started_at        TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,
  duration_ms       INTEGER,
  triggered_by      VARCHAR(20)   NOT NULL DEFAULT 'manual'
                      CHECK (triggered_by IN ('manual', 'schedule', 'api')),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_by        UUID          REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_report_runs_org
  ON report_runs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_runs_definition
  ON report_runs(definition_id);
CREATE INDEX IF NOT EXISTS idx_report_runs_status
  ON report_runs(status) WHERE status IN ('pending', 'running');

CREATE TABLE IF NOT EXISTS report_exports (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  run_id            UUID          NOT NULL REFERENCES report_runs(id) ON DELETE CASCADE,
  organization_id   UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  format            VARCHAR(10)   NOT NULL CHECK (format IN ('pdf', 'csv', 'xlsx')),
  file_key          VARCHAR(500)  NOT NULL,
  file_size_bytes   INTEGER,
  expires_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  download_count    INTEGER       NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_report_exports_run
  ON report_exports(run_id);
CREATE INDEX IF NOT EXISTS idx_report_exports_expires
  ON report_exports(expires_at);

CREATE TABLE IF NOT EXISTS report_schedules (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id   UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  definition_id     UUID          NOT NULL REFERENCES report_definitions(id) ON DELETE CASCADE,
  name              VARCHAR(255)  NOT NULL,
  cron_expression   VARCHAR(100)  NOT NULL,
  timezone          VARCHAR(100)  NOT NULL DEFAULT 'America/New_York',
  formats           JSONB         NOT NULL DEFAULT '["pdf"]',
  recipient_emails  JSONB         NOT NULL DEFAULT '[]',
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  last_run_at       TIMESTAMPTZ,
  next_run_at       TIMESTAMPTZ,
  last_run_id       UUID          REFERENCES report_runs(id),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_by        UUID          REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_report_schedules_org
  ON report_schedules(organization_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_report_schedules_next_run
  ON report_schedules(next_run_at) WHERE is_active = TRUE;

CREATE OR REPLACE FUNCTION update_report_definitions_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION update_report_schedules_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS report_definitions_updated_at ON report_definitions;
CREATE TRIGGER report_definitions_updated_at
  BEFORE UPDATE ON report_definitions
  FOR EACH ROW EXECUTE FUNCTION update_report_definitions_updated_at();

DROP TRIGGER IF EXISTS report_schedules_updated_at ON report_schedules;
CREATE TRIGGER report_schedules_updated_at
  BEFORE UPDATE ON report_schedules
  FOR EACH ROW EXECUTE FUNCTION update_report_schedules_updated_at();
