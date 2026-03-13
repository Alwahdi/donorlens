-- Fix missing ON DELETE CASCADE on contact_interactions.organization_id FK
ALTER TABLE contact_interactions
  DROP CONSTRAINT IF EXISTS contact_interactions_organization_id_fkey;

ALTER TABLE contact_interactions
  ADD CONSTRAINT contact_interactions_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
