/**
 * Cross-Module Integration Tests
 *
 * Verifies that modules work together correctly through the HTTP layer.
 * Tests lifecycle flows, role enforcement across modules, multi-org isolation,
 * and consistent error shapes.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';
import { NotFoundError, ForbiddenError } from '../../src/infrastructure/errors/index.js';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock('../../src/modules/contacts/service.js', () => ({
  contactService: {
    listContacts: vi.fn(),
    getContact: vi.fn(),
    createContact: vi.fn(),
    updateContact: vi.fn(),
    deleteContact: vi.fn(),
  },
}));

vi.mock('../../src/modules/donations/service.js', () => ({
  donationService: {
    listDonations: vi.fn(),
    getDonation: vi.fn(),
    createDonation: vi.fn(),
    updateDonation: vi.fn(),
    deleteDonation: vi.fn(),
  },
}));

vi.mock('../../src/modules/campaigns/service.js', () => ({
  campaignService: {
    listCampaigns: vi.fn(),
    getCampaign: vi.fn(),
    createCampaign: vi.fn(),
    updateCampaign: vi.fn(),
    deleteCampaign: vi.fn(),
    getPublicCampaign: vi.fn(),
  },
}));

vi.mock('../../src/modules/events/service.js', () => ({
  eventService: {
    listEvents: vi.fn(),
    getEvent: vi.fn(),
    getEventWithStats: vi.fn(),
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    listTickets: vi.fn(),
    createTicket: vi.fn(),
    updateTicket: vi.fn(),
    listAttendees: vi.fn(),
    registerAttendee: vi.fn(),
    checkInAttendee: vi.fn(),
    cancelAttendee: vi.fn(),
    getStats: vi.fn(),
  },
}));

vi.mock('../../src/modules/onboarding/service.js', () => ({
  onboardingService: {
    getStatus: vi.fn(),
    bootstrapOnboarding: vi.fn(),
    saveOrgProfile: vi.fn(),
    saveNonprofitDetails: vi.fn(),
    saveAddress: vi.fn(),
    saveLeadership: vi.fn(),
    submitForVerification: vi.fn(),
    getVerification: vi.fn(),
    getVerificationQueue: vi.fn(),
    reviewVerification: vi.fn(),
  },
}));

vi.mock('../../src/modules/payments/service.js', () => ({
  paymentService: {
    getOrCreateConnectAccount: vi.fn(),
    createConnectOnboardingLink: vi.fn(),
    getConnectAccountStatus: vi.fn(),
    createDonationPaymentIntent: vi.fn(),
    createTicketPaymentIntent: vi.fn(),
    refundPayment: vi.fn(),
    listPayments: vi.fn(),
    getPayment: vi.fn(),
    getOrCreateSubscription: vi.fn(),
    createSubscriptionCheckout: vi.fn(),
    createCustomerPortalSession: vi.fn(),
  },
}));

vi.mock('../../src/modules/payments/webhook.js', () => ({
  handleStripeWebhook: vi.fn(),
}));

vi.mock('stripe', () => ({
  default: vi.fn().mockImplementation(() => ({
    webhooks: { constructEvent: vi.fn() },
  })),
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

vi.mock('../../src/infrastructure/auth/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/infrastructure/auth/index.js')>();
  return { ...actual, requireVerifiedOrg: async () => {} };
});

vi.mock('../../src/infrastructure/auth/verified-org.middleware.js', () => ({
  requireVerifiedOrg: async () => {},
}));

vi.mock('../../src/modules/contacts/interaction.service.js', () => ({
  interactionService: {
    listInteractions: vi.fn(),
    createInteraction: vi.fn(),
    deleteInteraction: vi.fn(),
    getUpcomingFollowUpCount: vi.fn().mockResolvedValue(0),
  },
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { contactService } from '../../src/modules/contacts/service.js';
import { donationService } from '../../src/modules/donations/service.js';
import { campaignService } from '../../src/modules/campaigns/service.js';
import { eventService } from '../../src/modules/events/service.js';
import { onboardingService } from '../../src/modules/onboarding/service.js';
import { paymentService } from '../../src/modules/payments/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const contacts = contactService as Record<string, ReturnType<typeof vi.fn>>;
const donations = donationService as Record<string, ReturnType<typeof vi.fn>>;
const campaigns = campaignService as Record<string, ReturnType<typeof vi.fn>>;
const events = eventService as Record<string, ReturnType<typeof vi.fn>>;
const onboarding = onboardingService as Record<string, ReturnType<typeof vi.fn>>;
const payments = paymentService as Record<string, ReturnType<typeof vi.fn>>;

// ---------------------------------------------------------------------------
// Constants & fixtures
// ---------------------------------------------------------------------------

const ORG_A = 'org-a-id';
const ORG_B = 'org-b-id';
const CONTACT_ID = '00000000-0000-4000-8000-000000000010';
const DONATION_ID = '00000000-0000-4000-8000-000000000020';
const CAMPAIGN_ID = '00000000-0000-4000-8000-000000000030';
const EVENT_ID = '00000000-0000-4000-8000-000000000040';
const TICKET_ID = '00000000-0000-4000-8000-000000000001';
const ATTENDEE_ID = '00000000-0000-4000-8000-000000000050';

const mockContact = {
  id: CONTACT_ID,
  organizationId: ORG_A,
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  donorStatus: 'active',
};

const mockDonation = {
  id: DONATION_ID,
  organizationId: ORG_A,
  contactId: CONTACT_ID,
  amountCents: 10000,
  currency: 'usd',
  status: 'succeeded',
  campaignName: 'Spring Appeal',
};

const mockCampaign = {
  id: CAMPAIGN_ID,
  organizationId: ORG_A,
  name: 'Spring Appeal',
  slug: 'spring-appeal',
  status: 'active',
  goalAmount: 100000,
};

const mockEvent = {
  id: EVENT_ID,
  organizationId: ORG_A,
  name: 'Annual Gala',
  status: 'published',
  totalAttendees: 50,
  checkedIn: 20,
};

const mockTicket = {
  id: TICKET_ID,
  event_id: EVENT_ID,
  name: 'General Admission',
  price: 5000,
  capacity: 100,
};

const mockAttendee = {
  id: ATTENDEE_ID,
  event_id: EVENT_ID,
  email: 'attendee@example.com',
  first_name: 'Test',
  last_name: 'Attendee',
  status: 'registered',
  ticket_id: TICKET_ID,
};

const onboardingStatus = (overrides: Record<string, any> = {}) => ({
  organizationId: ORG_A,
  verificationStatus: 'not_started',
  steps: { orgProfile: false, nonprofitDetails: false, address: false, leadership: false },
  onboardingCompleted: false,
  ...overrides,
});

// Token factories
const ownerTokenA = () => createTestToken({ sub: 'user-1', organizationId: ORG_A, role: 'owner' });
const ownerTokenB = () => createTestToken({ sub: 'user-2', organizationId: ORG_B, role: 'owner' });
const adminTokenA = () => createTestToken({ sub: 'user-3', organizationId: ORG_A, role: 'admin' });
const memberTokenA = () =>
  createTestToken({ sub: 'user-4', organizationId: ORG_A, role: 'member' });
const viewerTokenA = () =>
  createTestToken({ sub: 'user-5', organizationId: ORG_A, role: 'viewer' });

const emptyPage = { data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } };
const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });
const jsonHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ===========================================================================
// 1. Full Donor -> Donation lifecycle
// ===========================================================================
describe('Donor -> Donation lifecycle', () => {
  it('create contact then create donation referencing that contact', async () => {
    contacts.createContact.mockResolvedValueOnce(mockContact);

    const contactRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ firstName: 'Jane', donorStatus: 'prospect' }),
    });
    expect(contactRes.statusCode).toBe(201);

    donations.createDonation.mockResolvedValueOnce(mockDonation);

    const donationRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        donorName: 'Jane Doe',
        contactId: CONTACT_ID,
        amount: 10000,
        date: '2026-02-15',
        paymentMethod: 'card',
      }),
    });
    expect(donationRes.statusCode).toBe(201);
  });

  it('create donation with nonexistent contact — service resolves internally', async () => {
    donations.createDonation.mockResolvedValueOnce({
      ...mockDonation,
      contactId: 'auto-created-contact-id',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        donorName: 'Unknown Donor',
        amount: 5000,
        date: '2026-02-15',
        paymentMethod: 'check',
      }),
    });

    expect(res.statusCode).toBe(201);
    expect(donations.createDonation).toHaveBeenCalledTimes(1);
  });

  it('donor list still works after donation creation', async () => {
    contacts.listContacts.mockResolvedValueOnce({
      data: [mockContact],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});

// ===========================================================================
// 2. Campaign -> Donation linking
// ===========================================================================
describe('Campaign -> Donation linking', () => {
  it('create campaign then create donation with campaign reference', async () => {
    campaigns.createCampaign.mockResolvedValueOnce(mockCampaign);

    const campaignRes = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ name: 'Spring Appeal', slug: 'spring-appeal', status: 'draft' }),
    });
    expect(campaignRes.statusCode).toBe(201);

    donations.createDonation.mockResolvedValueOnce(mockDonation);

    const donationRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        donorName: 'Jane Doe',
        amount: 10000,
        date: '2026-02-15',
        paymentMethod: 'card',
        campaignName: 'Spring Appeal',
      }),
    });
    expect(donationRes.statusCode).toBe(201);
  });

  it('list donations with campaign filter returns matching donations', async () => {
    donations.listDonations.mockResolvedValueOnce({
      data: [mockDonation],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations?campaign=Spring+Appeal',
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
    expect(donations.listDonations).toHaveBeenCalledTimes(1);
  });

  it('donations remain queryable after campaign deletion', async () => {
    campaigns.deleteCampaign.mockResolvedValueOnce(undefined);

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: authHeader(ownerTokenA()),
    });
    expect(deleteRes.statusCode).toBe(204);

    donations.listDonations.mockResolvedValueOnce({
      data: [mockDonation],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: authHeader(ownerTokenA()),
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data[0].campaignName).toBe('Spring Appeal');
  });
});

// ===========================================================================
// 3. Event -> Ticket -> Attendee flow
// ===========================================================================
describe('Event -> Ticket -> Attendee flow', () => {
  it('create event -> create ticket -> register attendee', async () => {
    events.createEvent.mockResolvedValueOnce(mockEvent);

    const eventRes = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        name: 'Annual Gala',
        status: 'draft',
        start_date: '2026-06-01T18:00:00Z',
      }),
    });
    expect(eventRes.statusCode).toBe(201);

    events.createTicket.mockResolvedValueOnce(mockTicket);

    const ticketRes = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/tickets`,
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ name: 'GA', price: 5000, capacity: 100 }),
    });
    expect(ticketRes.statusCode).toBe(201);

    events.registerAttendee.mockResolvedValueOnce(mockAttendee);

    const attendeeRes = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        email: 'attendee@example.com',
        first_name: 'Test',
        last_name: 'Attendee',
        ticket_id: TICKET_ID,
      }),
    });
    expect(attendeeRes.statusCode).toBe(201);
  });

  it('check-in attendee via PATCH returns 200', async () => {
    events.checkInAttendee.mockResolvedValueOnce({ ...mockAttendee, status: 'checked_in' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_ID}/check-in`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
  });

  it('cancel attendee via PATCH returns 200', async () => {
    events.cancelAttendee.mockResolvedValueOnce({ ...mockAttendee, status: 'cancelled' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_ID}/cancel`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
  });

  it('get event stats returns aggregated data with attendee counts', async () => {
    events.getEventWithStats.mockResolvedValueOnce({
      ...mockEvent,
      totalAttendees: 50,
      checkedIn: 20,
      cancelled: 5,
      revenue: 250000,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.totalAttendees).toBe(50);
    expect(body.data.checkedIn).toBe(20);
  });
});

// ===========================================================================
// 4. Onboarding -> Payment gating
// ===========================================================================
describe('Onboarding -> Payment gating', () => {
  it('payment connect status accessible for authenticated org', async () => {
    payments.getConnectAccountStatus.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments/connect/status',
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
  });

  it('complete onboarding flow: profile -> nonprofit -> address -> leadership -> submit', async () => {
    const stepStatus = (step: string, done: boolean) =>
      onboardingStatus({
        steps: {
          orgProfile: step === 'orgProfile' || done,
          nonprofitDetails: step === 'nonprofitDetails' || done,
          address: step === 'address' || done,
          leadership: step === 'leadership' || done,
        },
      });

    onboarding.saveOrgProfile.mockResolvedValueOnce(stepStatus('orgProfile', false));
    const profileRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        name: 'My Org',
        mission: 'Help people',
        website: 'https://example.org',
      }),
    });
    expect(profileRes.statusCode).toBe(200);

    onboarding.saveNonprofitDetails.mockResolvedValueOnce(stepStatus('nonprofitDetails', false));
    const nonprofitRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        einNumber: '12-3456789',
        nonprofitType: '501c3',
        missionStatement:
          'We help under-resourced communities by providing food, shelter, and job training to those in need.',
      }),
    });
    expect(nonprofitRes.statusCode).toBe(200);

    onboarding.saveAddress.mockResolvedValueOnce(stepStatus('address', false));
    const addressRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        addressLine1: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'US',
      }),
    });
    expect(addressRes.statusCode).toBe(200);

    onboarding.saveLeadership.mockResolvedValueOnce(stepStatus('leadership', true));
    const leadershipRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        title: 'Executive Director',
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@org.org',
      }),
    });
    expect(leadershipRes.statusCode).toBe(200);

    onboarding.submitForVerification.mockResolvedValueOnce(
      onboardingStatus({ verificationStatus: 'pending', onboardingCompleted: true })
    );
    const submitRes = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      }),
    });
    expect(submitRes.statusCode).toBe(201);
    expect(submitRes.json().data.verificationStatus).toBe('pending');
  });

  it('onboarding status returns current step progress', async () => {
    onboarding.getStatus.mockResolvedValueOnce(
      onboardingStatus({
        steps: { orgProfile: true, nonprofitDetails: true, address: false, leadership: false },
      })
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/status',
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(200);
    const steps = res.json().data.steps;
    expect(steps.orgProfile).toBe(true);
    expect(steps.address).toBe(false);
  });
});

// ===========================================================================
// 5. Role-based access across modules
// ===========================================================================
describe('Role-based access across modules', () => {
  it('owner can create contacts', async () => {
    contacts.createContact.mockResolvedValueOnce(mockContact);
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ firstName: 'Jane', donorStatus: 'prospect' }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('owner can create donations', async () => {
    donations.createDonation.mockResolvedValueOnce(mockDonation);
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({
        donorName: 'Jane',
        amount: 5000,
        date: '2026-02-15',
        paymentMethod: 'card',
      }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('owner can create events', async () => {
    events.createEvent.mockResolvedValueOnce(mockEvent);
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ name: 'Gala', status: 'draft', start_date: '2026-06-01T18:00:00Z' }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('owner can create campaigns', async () => {
    campaigns.createCampaign.mockResolvedValueOnce(mockCampaign);
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerTokenA()),
      body: JSON.stringify({ name: 'Test', slug: 'test', status: 'draft' }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('admin can create across contacts, donations, events, campaigns', async () => {
    contacts.createContact.mockResolvedValueOnce(mockContact);
    const contactRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(adminTokenA()),
      body: JSON.stringify({ firstName: 'Admin', donorStatus: 'prospect' }),
    });
    expect(contactRes.statusCode).toBe(201);

    donations.createDonation.mockResolvedValueOnce(mockDonation);
    const donationRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(adminTokenA()),
      body: JSON.stringify({
        donorName: 'Admin',
        amount: 5000,
        date: '2026-02-15',
        paymentMethod: 'card',
      }),
    });
    expect(donationRes.statusCode).toBe(201);
  });

  it('member can create contacts and donations but not delete', async () => {
    contacts.createContact.mockResolvedValueOnce(mockContact);
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(memberTokenA()),
      body: JSON.stringify({ firstName: 'Member', donorStatus: 'prospect' }),
    });
    expect(createRes.statusCode).toBe(201);

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: authHeader(memberTokenA()),
    });
    expect(deleteRes.statusCode).toBe(403);
  });

  it('viewer blocked from POST /api/contacts', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ firstName: 'Blocked', donorStatus: 'prospect' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('viewer blocked from POST /api/donations', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({
        donorName: 'X',
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('viewer blocked from POST /api/events', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ name: 'Blocked Event', start_date: '2026-06-01T18:00:00Z' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('viewer blocked from POST /api/campaigns', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ name: 'Blocked', slug: 'blocked' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('viewer blocked from DELETE across all modules', async () => {
    const deleteContact = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: authHeader(viewerTokenA()),
    });
    expect(deleteContact.statusCode).toBe(403);

    const deleteDonation = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${DONATION_ID}`,
      headers: authHeader(viewerTokenA()),
    });
    expect(deleteDonation.statusCode).toBe(403);

    const deleteCampaign = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: authHeader(viewerTokenA()),
    });
    expect(deleteCampaign.statusCode).toBe(403);
  });

  it('viewer can read across all modules', async () => {
    contacts.listContacts.mockResolvedValueOnce(emptyPage);
    const contactRes = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(viewerTokenA()),
    });
    expect(contactRes.statusCode).toBe(200);

    donations.listDonations.mockResolvedValueOnce(emptyPage);
    const donationRes = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: authHeader(viewerTokenA()),
    });
    expect(donationRes.statusCode).toBe(200);

    campaigns.listCampaigns.mockResolvedValueOnce(emptyPage);
    const campaignRes = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: authHeader(viewerTokenA()),
    });
    expect(campaignRes.statusCode).toBe(200);

    events.listEvents.mockResolvedValueOnce(emptyPage);
    const eventRes = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: authHeader(viewerTokenA()),
    });
    expect(eventRes.statusCode).toBe(200);
  });
});

// ===========================================================================
// 6. Multi-org isolation
// ===========================================================================
describe('Multi-org isolation', () => {
  it('Org B cannot see Org A contacts — returns 404', async () => {
    contacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: authHeader(ownerTokenB()),
    });

    expect(res.statusCode).toBe(404);
  });

  it('Org B cannot see Org A donations — returns 404', async () => {
    donations.getDonation.mockRejectedValueOnce(
      new NotFoundError('Donation not found', 'DONATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${DONATION_ID}`,
      headers: authHeader(ownerTokenB()),
    });

    expect(res.statusCode).toBe(404);
  });

  it('Org B cannot see Org A campaigns — returns 404', async () => {
    campaigns.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: authHeader(ownerTokenB()),
    });

    expect(res.statusCode).toBe(404);
  });

  it('Org B cannot see Org A events — returns 404', async () => {
    events.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Event not found', 'EVENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}`,
      headers: authHeader(ownerTokenB()),
    });

    expect(res.statusCode).toBe(404);
  });

  it('same user in Org A sees data, Org B sees empty', async () => {
    contacts.listContacts.mockResolvedValueOnce({
      data: [mockContact],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const orgARes = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(ownerTokenA()),
    });
    expect(orgARes.statusCode).toBe(200);
    expect(orgARes.json().data).toHaveLength(1);

    contacts.listContacts.mockResolvedValueOnce(emptyPage);

    const orgBRes = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(ownerTokenB()),
    });
    expect(orgBRes.statusCode).toBe(200);
    expect(orgBRes.json().data).toHaveLength(0);
  });

  it('Org B cannot update Org A contact — returns 404', async () => {
    contacts.updateContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: jsonHeaders(ownerTokenB()),
      body: JSON.stringify({ firstName: 'Hacked' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ===========================================================================
// 7. Consistent error shapes across modules
// ===========================================================================
describe('Consistent error shapes across modules', () => {
  it('404 from contacts has standard error shape', async () => {
    contacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('CONTACT_NOT_FOUND');
    expect(body.error.message).toBeDefined();
  });

  it('404 from donations has standard error shape', async () => {
    donations.getDonation.mockRejectedValueOnce(
      new NotFoundError('Donation not found', 'DONATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${DONATION_ID}`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('DONATION_NOT_FOUND');
    expect(body.error.message).toBeDefined();
  });

  it('404 from events has standard error shape', async () => {
    events.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Event not found', 'EVENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('EVENT_NOT_FOUND');
    expect(body.error.message).toBeDefined();
  });

  it('404 from campaigns has standard error shape', async () => {
    campaigns.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: authHeader(ownerTokenA()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('CAMPAIGN_NOT_FOUND');
    expect(body.error.message).toBeDefined();
  });

  it('403 from viewer across modules all have same error shape', async () => {
    const postContact = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ firstName: 'X', donorStatus: 'prospect' }),
    });

    const postDonation = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({
        donorName: 'X',
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });

    const postEvent = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ name: 'X', start_date: '2026-06-01T18:00:00Z' }),
    });

    const postCampaign = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(viewerTokenA()),
      body: JSON.stringify({ name: 'X', slug: 'x' }),
    });

    for (const res of [postContact, postDonation, postEvent, postCampaign]) {
      expect(res.statusCode).toBe(403);
      const body = res.json();
      expect(body.error).toBeDefined();
      expect(body.error.message).toBeDefined();
      expect(typeof body.error.code).toBe('string');
    }
  });

  it('all 404 errors across modules share the same top-level shape', async () => {
    contacts.getContact.mockRejectedValueOnce(new NotFoundError('Not found', 'CONTACT_NOT_FOUND'));
    donations.getDonation.mockRejectedValueOnce(
      new NotFoundError('Not found', 'DONATION_NOT_FOUND')
    );
    events.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Not found', 'EVENT_NOT_FOUND')
    );
    campaigns.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Not found', 'CAMPAIGN_NOT_FOUND')
    );

    const responses = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/contacts/${CONTACT_ID}`,
        headers: authHeader(ownerTokenA()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/donations/${DONATION_ID}`,
        headers: authHeader(ownerTokenA()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/events/${EVENT_ID}`,
        headers: authHeader(ownerTokenA()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/campaigns/${CAMPAIGN_ID}`,
        headers: authHeader(ownerTokenA()),
      }),
    ]);

    const shapes = responses.map((r) => {
      expect(r.statusCode).toBe(404);
      const body = r.json();
      return Object.keys(body.error).sort();
    });

    // All error objects should have the same set of keys
    for (let i = 1; i < shapes.length; i++) {
      expect(shapes[i]).toEqual(shapes[0]);
    }
  });
});
