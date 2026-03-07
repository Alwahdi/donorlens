export type InvitationStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'accepted' | 'declined' | 'maybe' | 'expired';

export interface EventInvitation {
  id: string;
  eventId: string;
  organizationId: string;
  contactId: string | null;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: InvitationStatus;
  rsvpToken: string;
  customMessage: string | null;
  ticketId: string | null;
  sentAt: string | null;
  openedAt: string | null;
  respondedAt: string | null;
  responseNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationStats {
  total: number;
  sent: number;
  accepted: number;
  declined: number;
  maybe: number;
  pending: number;
  noResponse: number;
}

export interface SendInvitationsInput {
  contact_ids?: string[];
  emails?: Array<{ email: string; first_name?: string; last_name?: string }>;
  custom_message?: string;
  ticket_id?: string;
}

export interface SendInvitationsResult {
  sent: number;
  skipped: number;
  invitations: EventInvitation[];
}

export interface RsvpResponse {
  response: 'accepted' | 'declined' | 'maybe';
  note?: string;
}

export interface InvitationWithEvent {
  invitation: EventInvitation;
  event: {
    id: string;
    name: string;
    description: string | null;
    startDate: string;
    endDate: string | null;
    venueName: string | null;
    venueAddress: string | null;
    isVirtual: boolean;
    virtualUrl: string | null;
    coverImageUrl: string | null;
    organizationName: string;
    organizationLogo: string | null;
  };
}

export interface InvitationListFilters {
  status?: InvitationStatus;
  page?: number;
  limit?: number;
}

export function mapInvitation(r: Record<string, any>): EventInvitation {
  return {
    id: r.id,
    eventId: r.eventId ?? r.event_id,
    organizationId: r.organizationId ?? r.organization_id,
    contactId: r.contactId ?? r.contact_id ?? null,
    email: r.email,
    firstName: r.firstName ?? r.first_name ?? null,
    lastName: r.lastName ?? r.last_name ?? null,
    status: r.status,
    rsvpToken: r.rsvpToken ?? r.rsvp_token,
    customMessage: r.customMessage ?? r.custom_message ?? null,
    ticketId: r.ticketId ?? r.ticket_id ?? null,
    sentAt: r.sentAt ?? r.sent_at ?? null,
    openedAt: r.openedAt ?? r.opened_at ?? null,
    respondedAt: r.respondedAt ?? r.responded_at ?? null,
    responseNote: r.responseNote ?? r.response_note ?? null,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}
