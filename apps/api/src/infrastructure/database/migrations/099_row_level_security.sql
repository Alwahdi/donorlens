-- Row-Level Security (RLS) policies for multi-tenant isolation
-- Enforces organization_id scoping at the database level as defense-in-depth

-- Enable RLS on core tenant-scoped tables
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE dashboard_layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;

-- Force RLS even for table owners (the application DB user)
ALTER TABLE contacts FORCE ROW LEVEL SECURITY;
ALTER TABLE donations FORCE ROW LEVEL SECURITY;
ALTER TABLE campaigns FORCE ROW LEVEL SECURITY;
ALTER TABLE events FORCE ROW LEVEL SECURITY;
ALTER TABLE event_tickets FORCE ROW LEVEL SECURITY;
ALTER TABLE event_attendees FORCE ROW LEVEL SECURITY;
ALTER TABLE tasks FORCE ROW LEVEL SECURITY;
ALTER TABLE segments FORCE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE dashboard_layouts FORCE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
ALTER TABLE import_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE workflows FORCE ROW LEVEL SECURITY;

-- Create a function to get the current org context from session variable
CREATE OR REPLACE FUNCTION current_org_id() RETURNS uuid AS $$
BEGIN
  RETURN current_setting('app.current_organization_id', true)::uuid;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- RLS policies — allow access only when organization_id matches the session variable
-- If no session variable is set, no rows are visible (fail-closed)

CREATE POLICY tenant_isolation ON contacts
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON donations
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON campaigns
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON events
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON event_tickets
  USING (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()));

CREATE POLICY tenant_isolation ON event_attendees
  USING (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()));

CREATE POLICY tenant_isolation ON tasks
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON segments
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON notifications
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON dashboard_layouts
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON support_tickets
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON import_jobs
  USING (organization_id = current_org_id());

CREATE POLICY tenant_isolation ON workflows
  USING (organization_id = current_org_id());

-- Superuser bypass policy — allows platform admin operations and migrations
-- The migration user and superuser roles bypass RLS by default
