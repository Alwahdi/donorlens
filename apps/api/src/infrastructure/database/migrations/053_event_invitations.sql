CREATE TABLE IF NOT EXISTS event_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  email VARCHAR(255) NOT NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'delivered', 'opened', 'accepted', 'declined', 'maybe', 'expired')),
  rsvp_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  custom_message TEXT,
  ticket_id UUID REFERENCES event_tickets(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  response_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID,
  CONSTRAINT uq_event_invitation_email UNIQUE (event_id, email)
);

CREATE INDEX idx_event_invitations_event ON event_invitations(event_id);
CREATE INDEX idx_event_invitations_org ON event_invitations(organization_id);
CREATE INDEX idx_event_invitations_token ON event_invitations(rsvp_token);
CREATE INDEX idx_event_invitations_status ON event_invitations(event_id, status);
CREATE INDEX idx_event_invitations_contact ON event_invitations(contact_id);
