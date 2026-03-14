// ── Pagination ──────────────────────────────────────────────────────────────

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
}

// ── Contacts / Donors ───────────────────────────────────────────────────────

export type DonorStatus = 'active' | 'lapsed' | 'prospect' | 'inactive';

export interface Contact {
  id: string;
  organizationId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  donorStatus: DonorStatus;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate: string | null;
  notes: string | null;
  tags: string[];
  customFields: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateContactInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  donorStatus?: DonorStatus;
  notes?: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

export interface UpdateContactInput extends Partial<CreateContactInput> {
  totalGiven?: number;
  totalGifts?: number;
  lastGiftDate?: string | null;
}

export interface ContactListParams extends ListParams {
  donorStatus?: DonorStatus;
  tag?: string;
}

// ── Donations ───────────────────────────────────────────────────────────────

export type DonationStatus = 'completed' | 'pending' | 'failed' | 'refunded';

export type PaymentMethod =
  | 'card'
  | 'bank'
  | 'cash'
  | 'check'
  | 'zelle'
  | 'venmo'
  | 'paypal'
  | 'ach'
  | 'stripe_card'
  | 'stripe_ach';

export type RecurringFrequency = 'monthly' | 'quarterly' | 'annually';

export interface Donation {
  id: string;
  organizationId: string;
  contactId: string | null;
  campaignId: string | null;
  amount: number;
  currency: string;
  date: string;
  status: DonationStatus;
  paymentMethod: PaymentMethod;
  receiptNumber: string | null;
  donorName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  campaignName: string | null;
  notes: string | null;
  isRecurring: boolean;
  recurringFrequency: RecurringFrequency | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDonationInput {
  donorName: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  campaign?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
}

export interface DonationListParams extends ListParams {
  contactId?: string;
  campaignId?: string;
  isRecurring?: boolean;
  status?: DonationStatus;
  from?: string;
  to?: string;
}

// ── Campaigns ───────────────────────────────────────────────────────────────

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
export type CampaignType = 'Annual' | 'Special' | 'Program' | 'Capital';

export interface DonationTier {
  name: string;
  amount: number;
  description?: string;
}

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  description?: string;
  type?: CampaignType;
  status: CampaignStatus;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
  donationTiers?: DonationTier[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignListParams extends ListParams {
  status?: CampaignStatus;
  type?: CampaignType;
  sortBy?: 'name' | 'created_at' | 'raised_amount' | 'goal_amount' | 'donor_count' | 'start_date';
  sortOrder?: 'asc' | 'desc';
}

// ── Events ──────────────────────────────────────────────────────────────────

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type EventType = 'gala' | 'auction' | 'walk_run' | 'virtual' | 'conference' | 'other';
export type AttendeeStatus = 'registered' | 'checked_in' | 'cancelled' | 'no_show';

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

export interface EventListParams extends ListParams {
  status?: EventStatus;
  type?: EventType;
  campaignId?: string;
}

export interface EventAttendeeListParams extends ListParams {
  status?: AttendeeStatus;
}

// ── Webhooks ────────────────────────────────────────────────────────────────

export type WebhookEventType =
  | 'donation.created'
  | 'donation.updated'
  | 'donation.refunded'
  | 'contact.created'
  | 'contact.updated'
  | 'contact.deleted'
  | 'campaign.created'
  | 'campaign.updated'
  | 'campaign.completed'
  | 'event.created'
  | 'event.updated'
  | 'event.attendee.registered'
  | 'event.attendee.checked_in'
  | 'form.submitted'
  | 'pledge.created'
  | 'pledge.fulfilled'
  | 'recurring_donation.created'
  | 'recurring_donation.canceled';

export interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string;
  events: WebhookEventType[];
  enabled: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWebhookInput {
  url: string;
  events: WebhookEventType[];
  description?: string;
  enabled?: boolean;
}

export interface UpdateWebhookInput {
  url?: string;
  events?: WebhookEventType[];
  description?: string;
  enabled?: boolean;
}
