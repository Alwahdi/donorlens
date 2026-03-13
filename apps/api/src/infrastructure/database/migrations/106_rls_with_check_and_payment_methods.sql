-- Add WITH CHECK clauses to all existing RLS policies (prevents INSERT/UPDATE bypass)
-- and add RLS + unique partial index for saved_payment_methods

-- Drop and recreate policies with WITH CHECK
DROP POLICY IF EXISTS tenant_isolation ON contacts;
CREATE POLICY tenant_isolation ON contacts
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON donations;
CREATE POLICY tenant_isolation ON donations
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON campaigns;
CREATE POLICY tenant_isolation ON campaigns
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON events;
CREATE POLICY tenant_isolation ON events
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON event_tickets;
CREATE POLICY tenant_isolation ON event_tickets
  USING (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()))
  WITH CHECK (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()));

DROP POLICY IF EXISTS tenant_isolation ON event_attendees;
CREATE POLICY tenant_isolation ON event_attendees
  USING (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()))
  WITH CHECK (event_id IN (SELECT id FROM events WHERE organization_id = current_org_id()));

DROP POLICY IF EXISTS tenant_isolation ON tasks;
CREATE POLICY tenant_isolation ON tasks
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON segments;
CREATE POLICY tenant_isolation ON segments
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON notifications;
CREATE POLICY tenant_isolation ON notifications
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON dashboard_layouts;
CREATE POLICY tenant_isolation ON dashboard_layouts
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON support_tickets;
CREATE POLICY tenant_isolation ON support_tickets
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON import_jobs;
CREATE POLICY tenant_isolation ON import_jobs
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation ON workflows;
CREATE POLICY tenant_isolation ON workflows
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

-- Enable RLS on saved_payment_methods
ALTER TABLE saved_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_payment_methods FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON saved_payment_methods
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

-- Unique partial index: only one default payment method per contact per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_default_per_contact
  ON saved_payment_methods(organization_id, contact_id)
  WHERE is_default = TRUE;
