export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type EventType = 'gala' | 'auction' | 'walk_run' | 'virtual' | 'conference' | 'other';
export type AttendeeStatus = 'registered' | 'checked_in' | 'cancelled' | 'no_show';

// ── Event ────────────────────────────────────────────────────────────────────

export interface Event {
  id: string;
  name: string;
  slug: string;
  description?: string;
  type?: EventType;
  status: EventStatus;
  venueName?: string;
  venueAddress?: string;
  isVirtual: boolean;
  virtualUrl?: string;
  startDate: string;
  endDate?: string;
  capacity?: number;
  coverImageUrl?: string;
  registrationRequired: boolean;
  registrationDeadline?: string;
  campaignId?: string;
  attendeeCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventRecord {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description?: string;
  type?: EventType;
  status: EventStatus;
  venue_name?: string;
  venue_address?: string;
  is_virtual: boolean;
  virtual_url?: string;
  start_date: string;
  end_date?: string;
  capacity?: number;
  cover_image_url?: string;
  registration_required: boolean;
  registration_deadline?: string;
  campaign_id?: string;
  attendee_count?: number;
  created_at: string;
  updated_at: string;
}

export function mapEvent(r: EventRecord & Record<string, any>): Event {
  const rawAttendeeCount = r.attendeeCount ?? r.attendee_count;
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    type: r.type,
    status: r.status,
    venueName: r.venueName ?? r.venue_name,
    venueAddress: r.venueAddress ?? r.venue_address,
    isVirtual: r.isVirtual ?? r.is_virtual ?? false,
    virtualUrl: r.virtualUrl ?? r.virtual_url,
    startDate: r.startDate ?? r.start_date,
    endDate: r.endDate ?? r.end_date,
    capacity: r.capacity,
    coverImageUrl: r.coverImageUrl ?? r.cover_image_url,
    registrationRequired: r.registrationRequired ?? r.registration_required ?? false,
    registrationDeadline: r.registrationDeadline ?? r.registration_deadline,
    campaignId: r.campaignId ?? r.campaign_id,
    attendeeCount: rawAttendeeCount ? Number(rawAttendeeCount) : undefined,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

// ── Ticket ───────────────────────────────────────────────────────────────────

export interface EventTicket {
  id: string;
  eventId: string;
  name: string;
  description?: string;
  price: number;
  capacity?: number;
  soldCount: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventTicketRecord {
  id: string;
  event_id: string;
  name: string;
  description?: string;
  price: number;
  capacity?: number;
  sold_count: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export function mapEventTicket(r: EventTicketRecord & Record<string, any>): EventTicket {
  return {
    id: r.id,
    eventId: r.eventId ?? r.event_id,
    name: r.name,
    description: r.description,
    price: Number(r.price) ?? 0,
    capacity: r.capacity,
    soldCount: r.soldCount ?? r.sold_count ?? 0,
    isActive: r.isActive ?? r.is_active ?? true,
    sortOrder: r.sortOrder ?? r.sort_order ?? 0,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

// ── Attendee ─────────────────────────────────────────────────────────────────

export interface EventAttendee {
  id: string;
  eventId: string;
  contactId?: string;
  ticketId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  status: AttendeeStatus;
  registrationDate: string;
  checkInDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventAttendeeRecord {
  id: string;
  event_id: string;
  contact_id?: string;
  ticket_id?: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  status: AttendeeStatus;
  registration_date: string;
  check_in_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export function mapEventAttendee(r: EventAttendeeRecord & Record<string, any>): EventAttendee {
  return {
    id: r.id,
    eventId: r.eventId ?? r.event_id,
    contactId: r.contactId ?? r.contact_id,
    ticketId: r.ticketId ?? r.ticket_id,
    firstName: r.firstName ?? r.first_name,
    lastName: r.lastName ?? r.last_name,
    email: r.email,
    phone: r.phone,
    status: r.status,
    registrationDate: r.registrationDate ?? r.registration_date,
    checkInDate: r.checkInDate ?? r.check_in_date,
    notes: r.notes,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export interface EventStats {
  totalAttendees: number;
  checkedIn: number;
  cancelled: number;
  noShow: number;
  capacity: number | null;
  ticketRevenue: number;
  soldCount: number;
}

// ── Input Types ───────────────────────────────────────────────────────────────

export interface CreateEventInput {
  name: string;
  description?: string;
  type?: EventType;
  status?: EventStatus;
  venue_name?: string;
  venue_address?: string;
  is_virtual?: boolean;
  virtual_url?: string;
  start_date: string;
  end_date?: string;
  capacity?: number;
  cover_image_url?: string;
  registration_required?: boolean;
  registration_deadline?: string;
  campaign_id?: string;
}

export interface UpdateEventInput extends Partial<Omit<CreateEventInput, 'start_date'>> {
  start_date?: string;
  slug?: string;
}

export interface EventListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: EventStatus;
  type?: EventType;
  campaignId?: string;
}

export interface CreateTicketInput {
  name: string;
  description?: string;
  price?: number;
  capacity?: number;
  sort_order?: number;
}

export interface UpdateTicketInput extends Partial<CreateTicketInput> {
  is_active?: boolean;
}

export interface CreateAttendeeInput {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  ticket_id?: string;
  contact_id?: string;
  notes?: string;
}

// ── Clone / Template / Bulk Types ────────────────────────────────────────────

export interface CloneEventInput {
  name?: string;
}

export interface BulkStatusChangeInput {
  event_ids: string[];
  target_status: 'published' | 'cancelled' | 'completed';
}

export interface BulkStatusChangeResult {
  updated: number;
  failed: number;
  errors: string[];
}

export interface SaveAsTemplateInput {
  template_name: string;
}

export interface CreateFromTemplateInput {
  name: string;
  start_date: string;
  end_date?: string;
  venue_name?: string;
  venue_address?: string;
}

export interface TemplateFilters {
  page?: number;
  limit?: number;
}

export interface EventActivityEntry {
  id: string;
  eventId: string;
  action: string;
  entityType?: string;
  entityId?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface UpdateAttendeeInput {
  status?: AttendeeStatus;
  notes?: string;
  check_in_date?: string;
}

export type WaitlistStatus = 'waiting' | 'offered' | 'accepted' | 'declined' | 'expired';

export interface EventWaitlistEntry {
  id: string;
  eventId: string;
  ticketId?: string;
  contactId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  position: number;
  status: WaitlistStatus;
  offeredAt?: string;
  expiresAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventWaitlistEntryRecord {
  id: string;
  event_id: string;
  ticket_id?: string;
  contact_id?: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  position: number;
  status: WaitlistStatus;
  offered_at?: string;
  expires_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export function mapWaitlistEntry(r: EventWaitlistEntryRecord & Record<string, any>): EventWaitlistEntry {
  return {
    id: r.id,
    eventId: r.eventId ?? r.event_id,
    ticketId: r.ticketId ?? r.ticket_id,
    contactId: r.contactId ?? r.contact_id,
    firstName: r.firstName ?? r.first_name,
    lastName: r.lastName ?? r.last_name,
    email: r.email,
    phone: r.phone,
    position: r.position,
    status: r.status,
    offeredAt: r.offeredAt ?? r.offered_at,
    expiresAt: r.expiresAt ?? r.expires_at,
    notes: r.notes,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

export interface JoinWaitlistInput {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  ticket_id?: string;
  contact_id?: string;
  notes?: string;
}
