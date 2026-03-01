export type EventType = 'gala' | 'auction' | 'walk_run' | 'virtual' | 'conference' | 'other';
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type AttendeeStatus = 'registered' | 'checked_in' | 'cancelled' | 'no_show';

export interface Event {
  id: string;
  organizationId: string;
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
  createdAt: string;
  updatedAt: string;
}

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

export interface EventStats {
  totalAttendees: number;
  checkedIn: number;
  cancelled: number;
  noShow: number;
  capacity: number | null;
  ticketRevenue: number;
  soldCount: number;
}

export interface EventWithStats extends Event {
  stats: EventStats;
  tickets: EventTicket[];
}

export interface EventFilters {
  search?: string;
  createdAfter?: string;
  createdBefore?: string;
}
