/**
 * Business Scenario Integration Tests
 *
 * End-to-end business scenarios that verify complete user journeys
 * through multiple modules. Each scenario represents a real-world
 * workflow a nonprofit would perform on the platform.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';
import { NotFoundError, ForbiddenError } from '../../src/infrastructure/errors/index.js';

// ---------------------------------------------------------------------------
// Mocks — all modules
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

const ORG_ID = 'org-scenario-id';

const ownerToken = () =>
  createTestToken({ sub: 'user-owner', organizationId: ORG_ID, role: 'owner' });
const adminToken = () =>
  createTestToken({ sub: 'user-admin', organizationId: ORG_ID, role: 'admin' });
const memberToken = () =>
  createTestToken({ sub: 'user-member', organizationId: ORG_ID, role: 'member' });
const viewerToken = () =>
  createTestToken({ sub: 'user-viewer', organizationId: ORG_ID, role: 'viewer' });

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
// Scenario 1: New Organization Launch
// Complete onboarding → connect Stripe → create first campaign → add donors → record donations
// ===========================================================================
describe('Scenario: New Organization Launch', () => {
  it('Step 1: complete onboarding wizard', async () => {
    const stepResult = (step: string) => ({
      organizationId: ORG_ID,
      verificationStatus: 'not_started',
      steps: {
        orgProfile:
          ['orgProfile', 'nonprofitDetails', 'address', 'leadership'].includes(step) ||
          step === 'done',
        nonprofitDetails:
          ['nonprofitDetails', 'address', 'leadership'].includes(step) || step === 'done',
        address: ['address', 'leadership'].includes(step) || step === 'done',
        leadership: step === 'leadership' || step === 'done',
      },
      onboardingCompleted: step === 'done',
    });

    // Save org profile
    onboarding.saveOrgProfile.mockResolvedValueOnce(stepResult('orgProfile'));
    const profileRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        name: 'Hope Foundation',
        mission: 'Empower communities',
        website: 'https://hope.org',
      }),
    });
    expect(profileRes.statusCode).toBe(200);

    // Save nonprofit details
    onboarding.saveNonprofitDetails.mockResolvedValueOnce(stepResult('nonprofitDetails'));
    const nonprofitRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        einNumber: '98-7654321',
        nonprofitType: '501c3',
        missionStatement:
          'We empower under-resourced communities through education and economic development programs.',
      }),
    });
    expect(nonprofitRes.statusCode).toBe(200);

    // Save address
    onboarding.saveAddress.mockResolvedValueOnce(stepResult('address'));
    const addressRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        addressLine1: '456 Oak Ave',
        city: 'Chicago',
        state: 'IL',
        postalCode: '60601',
        country: 'US',
      }),
    });
    expect(addressRes.statusCode).toBe(200);

    // Save leadership
    onboarding.saveLeadership.mockResolvedValueOnce(stepResult('done'));
    const leadershipRes = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        title: 'CEO',
        firstName: 'Maria',
        lastName: 'Chen',
        email: 'maria@hope.org',
      }),
    });
    expect(leadershipRes.statusCode).toBe(200);

    // Submit for verification
    onboarding.submitForVerification.mockResolvedValueOnce({
      ...stepResult('done'),
      verificationStatus: 'pending',
    });
    const submitRes = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      }),
    });
    expect(submitRes.statusCode).toBe(201);
    expect(submitRes.json().data.verificationStatus).toBe('pending');
  });

  it('Step 2: check Stripe Connect status (not connected yet)', async () => {
    payments.getConnectAccountStatus.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments/connect/status',
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
  });

  it('Step 3: create first campaign', async () => {
    campaigns.createCampaign.mockResolvedValueOnce({
      id: 'camp-first',
      organizationId: ORG_ID,
      name: 'Spring Fundraiser 2026',
      slug: 'spring-fundraiser-2026',
      status: 'active',
      goalAmount: 50000,
      raisedAmount: 0,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        name: 'Spring Fundraiser 2026',
        slug: 'spring-fundraiser-2026',
        status: 'active',
        goalAmount: 50000,
      }),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.name).toBe('Spring Fundraiser 2026');
  });

  it('Step 4: add first donors', async () => {
    const donors = [
      { firstName: 'Alice', lastName: 'Donor', email: 'alice@mail.com', donorStatus: 'prospect' },
      { firstName: 'Bob', lastName: 'Giver', email: 'bob@mail.com', donorStatus: 'prospect' },
      { firstName: 'Carol', lastName: 'Smith', email: 'carol@mail.com', donorStatus: 'active' },
    ];

    for (let i = 0; i < donors.length; i++) {
      contacts.createContact.mockResolvedValueOnce({
        id: `donor-${i + 1}`,
        organizationId: ORG_ID,
        ...donors[i],
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify(donors[i]),
      });
      expect(res.statusCode).toBe(201);
    }
    expect(contacts.createContact).toHaveBeenCalledTimes(3);
  });

  it('Step 5: record donations from donors', async () => {
    const donationData = [
      {
        donorName: 'Alice Donor',
        contactId: 'donor-1',
        amount: 5000,
        date: '2026-02-10',
        paymentMethod: 'card',
      },
      {
        donorName: 'Bob Giver',
        contactId: 'donor-2',
        amount: 10000,
        date: '2026-02-12',
        paymentMethod: 'check',
      },
      {
        donorName: 'Carol Smith',
        contactId: 'donor-3',
        amount: 25000,
        date: '2026-02-15',
        paymentMethod: 'card',
      },
    ];

    for (let i = 0; i < donationData.length; i++) {
      donations.createDonation.mockResolvedValueOnce({
        id: `donation-${i + 1}`,
        organizationId: ORG_ID,
        ...donationData[i],
        status: 'succeeded',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/donations',
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify(donationData[i]),
      });
      expect(res.statusCode).toBe(201);
    }
    expect(donations.createDonation).toHaveBeenCalledTimes(3);
  });

  it('Step 6: verify campaign appears in list with donation data', async () => {
    campaigns.listCampaigns.mockResolvedValueOnce({
      data: [
        {
          id: 'camp-first',
          organizationId: ORG_ID,
          name: 'Spring Fundraiser 2026',
          status: 'active',
          goalAmount: 50000,
          raisedAmount: 40000,
        },
      ],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].raisedAmount).toBe(40000);
  });
});

// ===========================================================================
// Scenario 2: Fundraising Event Lifecycle
// Create event → add tickets → register attendees → check-in → view stats
// ===========================================================================
describe('Scenario: Fundraising Event Lifecycle', () => {
  const EVENT_ID = '550e8400-e29b-41d4-a716-446655440400';
  const TICKET_GA = '550e8400-e29b-41d4-a716-446655440100';
  const TICKET_VIP = '550e8400-e29b-41d4-a716-446655440101';
  const ATTENDEE_1 = '550e8400-e29b-41d4-a716-446655440200';
  const ATTENDEE_2 = '550e8400-e29b-41d4-a716-446655440201';
  const ATTENDEE_3 = '550e8400-e29b-41d4-a716-446655440202';

  it('Step 1: create event', async () => {
    events.createEvent.mockResolvedValueOnce({
      id: EVENT_ID,
      organizationId: ORG_ID,
      name: 'Annual Gala 2026',
      status: 'draft',
      start_date: '2026-06-15T18:00:00Z',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        name: 'Annual Gala 2026',
        status: 'draft',
        start_date: '2026-06-15T18:00:00Z',
      }),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.id).toBe(EVENT_ID);
  });

  it('Step 2: add General Admission and VIP ticket tiers', async () => {
    events.createTicket
      .mockResolvedValueOnce({
        id: TICKET_GA,
        event_id: EVENT_ID,
        name: 'General Admission',
        price: 5000,
        capacity: 200,
      })
      .mockResolvedValueOnce({
        id: TICKET_VIP,
        event_id: EVENT_ID,
        name: 'VIP',
        price: 15000,
        capacity: 50,
      });

    const gaRes = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/tickets`,
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ name: 'General Admission', price: 5000, capacity: 200 }),
    });
    expect(gaRes.statusCode).toBe(201);

    const vipRes = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/tickets`,
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ name: 'VIP', price: 15000, capacity: 50 }),
    });
    expect(vipRes.statusCode).toBe(201);
    expect(events.createTicket).toHaveBeenCalledTimes(2);
  });

  it('Step 3: publish event', async () => {
    events.updateEvent.mockResolvedValueOnce({
      id: EVENT_ID,
      organizationId: ORG_ID,
      name: 'Annual Gala 2026',
      status: 'published',
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/events/${EVENT_ID}`,
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ status: 'published' }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.status).toBe('published');
  });

  it('Step 4: register 3 attendees (2 GA, 1 VIP)', async () => {
    const attendees = [
      { email: 'alice@mail.com', first_name: 'Alice', last_name: 'Donor', ticket_id: TICKET_GA },
      { email: 'bob@mail.com', first_name: 'Bob', last_name: 'Giver', ticket_id: TICKET_GA },
      { email: 'carol@mail.com', first_name: 'Carol', last_name: 'Smith', ticket_id: TICKET_VIP },
    ];

    const ids = [ATTENDEE_1, ATTENDEE_2, ATTENDEE_3];

    for (let i = 0; i < attendees.length; i++) {
      events.registerAttendee.mockResolvedValueOnce({
        id: ids[i],
        event_id: EVENT_ID,
        ...attendees[i],
        status: 'registered',
      });

      const res = await app.inject({
        method: 'POST',
        url: `/api/events/${EVENT_ID}/attendees`,
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify(attendees[i]),
      });
      expect(res.statusCode).toBe(201);
    }
    expect(events.registerAttendee).toHaveBeenCalledTimes(3);
  });

  it('Step 5: check-in 2 of 3 attendees', async () => {
    events.checkInAttendee
      .mockResolvedValueOnce({ id: ATTENDEE_1, status: 'checked_in' })
      .mockResolvedValueOnce({ id: ATTENDEE_3, status: 'checked_in' });

    const checkIn1 = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_1}/check-in`,
      headers: authHeader(ownerToken()),
    });
    expect(checkIn1.statusCode).toBe(200);

    const checkIn3 = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_3}/check-in`,
      headers: authHeader(ownerToken()),
    });
    expect(checkIn3.statusCode).toBe(200);
  });

  it('Step 6: cancel 1 attendee', async () => {
    events.cancelAttendee.mockResolvedValueOnce({ id: ATTENDEE_2, status: 'cancelled' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_2}/cancel`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
  });

  it('Step 7: view event with aggregated stats', async () => {
    events.getEventWithStats.mockResolvedValueOnce({
      id: EVENT_ID,
      organizationId: ORG_ID,
      name: 'Annual Gala 2026',
      status: 'published',
      totalAttendees: 3,
      checkedIn: 2,
      cancelled: 1,
      revenue: 25000,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.totalAttendees).toBe(3);
    expect(data.checkedIn).toBe(2);
    expect(data.cancelled).toBe(1);
    expect(data.revenue).toBe(25000);
  });

  it('Step 8: list all attendees', async () => {
    events.listAttendees.mockResolvedValueOnce({
      data: [
        { id: ATTENDEE_1, first_name: 'Alice', last_name: 'Donor', status: 'checked_in' },
        { id: ATTENDEE_2, first_name: 'Bob', last_name: 'Giver', status: 'cancelled' },
        { id: ATTENDEE_3, first_name: 'Carol', last_name: 'Smith', status: 'checked_in' },
      ],
      pagination: { total: 3, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(3);
  });
});

// ===========================================================================
// Scenario 3: Donor Lifecycle Management
// Create donor → track donations over time → update status → view history → delete
// ===========================================================================
describe('Scenario: Donor Lifecycle Management', () => {
  const DONOR_ID = '550e8400-e29b-41d4-a716-446655440300';

  it('Step 1: create prospect donor', async () => {
    contacts.createContact.mockResolvedValueOnce({
      id: DONOR_ID,
      organizationId: ORG_ID,
      firstName: 'David',
      lastName: 'Philanthropist',
      email: 'david@wealth.com',
      donorStatus: 'prospect',
      totalGiven: 0,
      totalGifts: 0,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        firstName: 'David',
        lastName: 'Philanthropist',
        email: 'david@wealth.com',
        donorStatus: 'prospect',
      }),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.donorStatus).toBe('prospect');
  });

  it('Step 2: record first donation — donor becomes active', async () => {
    donations.createDonation.mockResolvedValueOnce({
      id: 'don-1',
      organizationId: ORG_ID,
      contactId: DONOR_ID,
      donorName: 'David Philanthropist',
      amount: 100000,
      date: '2026-01-15',
      paymentMethod: 'card',
      status: 'succeeded',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'David Philanthropist',
        contactId: DONOR_ID,
        amount: 100000,
        date: '2026-01-15',
        paymentMethod: 'card',
      }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('Step 3: update donor status to active', async () => {
    contacts.updateContact.mockResolvedValueOnce({
      id: DONOR_ID,
      organizationId: ORG_ID,
      firstName: 'David',
      lastName: 'Philanthropist',
      donorStatus: 'active',
      totalGiven: 100000,
      totalGifts: 1,
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${DONOR_ID}`,
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ donorStatus: 'active' }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.donorStatus).toBe('active');
  });

  it('Step 4: record second donation', async () => {
    donations.createDonation.mockResolvedValueOnce({
      id: 'don-2',
      organizationId: ORG_ID,
      contactId: DONOR_ID,
      donorName: 'David Philanthropist',
      amount: 250000,
      date: '2026-02-15',
      paymentMethod: 'bank',
      status: 'succeeded',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'David Philanthropist',
        contactId: DONOR_ID,
        amount: 250000,
        date: '2026-02-15',
        paymentMethod: 'bank',
      }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('Step 5: view donor profile with updated totals', async () => {
    contacts.getContact.mockResolvedValueOnce({
      id: DONOR_ID,
      organizationId: ORG_ID,
      firstName: 'David',
      lastName: 'Philanthropist',
      donorStatus: 'active',
      totalGiven: 350000,
      totalGifts: 2,
      lastGiftDate: '2026-02-15',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${DONOR_ID}`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.totalGiven).toBe(350000);
    expect(data.totalGifts).toBe(2);
  });

  it('Step 6: list donations filtered by contact', async () => {
    donations.listDonations.mockResolvedValueOnce({
      data: [
        { id: 'don-1', contactId: DONOR_ID, amount: 100000, date: '2026-01-15' },
        { id: 'don-2', contactId: DONOR_ID, amount: 250000, date: '2026-02-15' },
      ],
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations?contactId=${encodeURIComponent(DONOR_ID)}`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });

  it('Step 7: delete donor', async () => {
    contacts.deleteContact.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${DONOR_ID}`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(204);
  });

  it('Step 8: deleted donor returns 404', async () => {
    contacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${DONOR_ID}`,
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(404);
  });
});

// ===========================================================================
// Scenario 4: Multi-Campaign Fundraising
// Create multiple campaigns → record donations across campaigns → verify isolation
// ===========================================================================
describe('Scenario: Multi-Campaign Fundraising', () => {
  const CAMP_A = '00000000-0000-4000-8000-000000000010';
  const CAMP_B = '00000000-0000-4000-8000-000000000011';

  it('create two campaigns', async () => {
    campaigns.createCampaign
      .mockResolvedValueOnce({
        id: CAMP_A,
        organizationId: ORG_ID,
        name: 'Annual Fund',
        slug: 'annual-fund',
        status: 'active',
      })
      .mockResolvedValueOnce({
        id: CAMP_B,
        organizationId: ORG_ID,
        name: 'Building Campaign',
        slug: 'building-campaign',
        status: 'active',
      });

    const resA = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ name: 'Annual Fund', slug: 'annual-fund', status: 'active' }),
    });
    expect(resA.statusCode).toBe(201);

    const resB = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        name: 'Building Campaign',
        slug: 'building-campaign',
        status: 'active',
      }),
    });
    expect(resB.statusCode).toBe(201);
  });

  it('record donations to different campaigns', async () => {
    donations.createDonation
      .mockResolvedValueOnce({
        id: 'don-a1',
        organizationId: ORG_ID,
        campaign: 'Annual Fund',
        amount: 5000,
      })
      .mockResolvedValueOnce({
        id: 'don-b1',
        organizationId: ORG_ID,
        campaign: 'Building Campaign',
        amount: 50000,
      })
      .mockResolvedValueOnce({
        id: 'don-a2',
        organizationId: ORG_ID,
        campaign: 'Annual Fund',
        amount: 10000,
      });

    const res1 = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'A',
        amount: 5000,
        date: '2026-02-01',
        paymentMethod: 'card',
        campaign: CAMP_A,
      }),
    });
    expect(res1.statusCode).toBe(201);

    const res2 = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'B',
        amount: 50000,
        date: '2026-02-02',
        paymentMethod: 'bank',
        campaign: CAMP_B,
      }),
    });
    expect(res2.statusCode).toBe(201);

    const res3 = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'C',
        amount: 10000,
        date: '2026-02-03',
        paymentMethod: 'check',
        campaign: CAMP_A,
      }),
    });
    expect(res3.statusCode).toBe(201);
  });

  it('query donations by campaign filter', async () => {
    donations.listDonations.mockResolvedValueOnce({
      data: [
        { id: 'don-a1', campaign: 'Annual Fund', amount: 5000 },
        { id: 'don-a2', campaign: 'Annual Fund', amount: 10000 },
      ],
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations?campaign=Annual+Fund',
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });

  it('update campaign to completed status', async () => {
    campaigns.updateCampaign.mockResolvedValueOnce({
      id: CAMP_A,
      organizationId: ORG_ID,
      name: 'Annual Fund',
      status: 'completed',
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/campaigns/${CAMP_A}`,
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ status: 'completed' }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.status).toBe('completed');
  });
});

// ===========================================================================
// Scenario 5: Team Role Collaboration
// Verify that different roles can perform their expected actions across modules
// ===========================================================================
describe('Scenario: Team Role Collaboration', () => {
  it('owner creates campaign, admin adds donors, member records donations, viewer reads all', async () => {
    // Owner creates campaign
    campaigns.createCampaign.mockResolvedValueOnce({
      id: 'camp-collab',
      organizationId: ORG_ID,
      name: 'Team Campaign',
      status: 'active',
    });
    const campRes = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ name: 'Team Campaign', slug: 'team', status: 'active' }),
    });
    expect(campRes.statusCode).toBe(201);

    // Admin adds donor
    contacts.createContact.mockResolvedValueOnce({
      id: 'donor-team',
      organizationId: ORG_ID,
      firstName: 'Team',
      lastName: 'Donor',
    });
    const donorRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: jsonHeaders(adminToken()),
      body: JSON.stringify({ firstName: 'Team', lastName: 'Donor', donorStatus: 'prospect' }),
    });
    expect(donorRes.statusCode).toBe(201);

    // Member records donation
    donations.createDonation.mockResolvedValueOnce({
      id: 'don-team',
      organizationId: ORG_ID,
      amount: 2500,
    });
    const donRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(memberToken()),
      body: JSON.stringify({
        donorName: 'Team Donor',
        amount: 2500,
        date: '2026-02-18',
        paymentMethod: 'card',
      }),
    });
    expect(donRes.statusCode).toBe(201);

    // Viewer can read all
    contacts.listContacts.mockResolvedValueOnce({
      data: [{ id: 'donor-team' }],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const viewContacts = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(viewerToken()),
    });
    expect(viewContacts.statusCode).toBe(200);

    donations.listDonations.mockResolvedValueOnce({
      data: [{ id: 'don-team' }],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const viewDonations = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: authHeader(viewerToken()),
    });
    expect(viewDonations.statusCode).toBe(200);

    campaigns.listCampaigns.mockResolvedValueOnce({
      data: [{ id: 'camp-collab' }],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    const viewCampaigns = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: authHeader(viewerToken()),
    });
    expect(viewCampaigns.statusCode).toBe(200);
  });

  it('viewer cannot create anything', async () => {
    const results = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: jsonHeaders(viewerToken()),
        body: JSON.stringify({ firstName: 'X' }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/donations',
        headers: jsonHeaders(viewerToken()),
        body: JSON.stringify({
          donorName: 'X',
          amount: 1,
          date: '2026-01-01',
          paymentMethod: 'card',
        }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/campaigns',
        headers: jsonHeaders(viewerToken()),
        body: JSON.stringify({ name: 'X', slug: 'x' }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/events',
        headers: jsonHeaders(viewerToken()),
        body: JSON.stringify({ name: 'X', start_date: '2026-06-15T18:00:00Z' }),
      }),
    ]);

    for (const res of results) {
      expect(res.statusCode).toBe(403);
    }
  });

  it('member cannot delete anything', async () => {
    const FAKE_UUID = '550e8400-e29b-41d4-a716-446655440999';
    const results = await Promise.all([
      app.inject({
        method: 'DELETE',
        url: `/api/contacts/${FAKE_UUID}`,
        headers: authHeader(memberToken()),
      }),
      app.inject({
        method: 'DELETE',
        url: `/api/donations/${FAKE_UUID}`,
        headers: authHeader(memberToken()),
      }),
      app.inject({
        method: 'DELETE',
        url: `/api/campaigns/${FAKE_UUID}`,
        headers: authHeader(memberToken()),
      }),
    ]);

    for (const res of results) {
      expect(res.statusCode).toBe(403);
    }
  });
});

// ===========================================================================
// Scenario 6: Payment Flow
// Check connect status → start onboarding → create donation payment intent
// ===========================================================================
describe('Scenario: Payment Collection Flow', () => {
  it('check connect status → start onboarding → get link', async () => {
    // Check status — not connected
    payments.getConnectAccountStatus.mockResolvedValueOnce(null);
    const statusRes = await app.inject({
      method: 'GET',
      url: '/api/payments/connect/status',
      headers: authHeader(ownerToken()),
    });
    expect(statusRes.statusCode).toBe(200);

    // Start connect onboarding — route wraps return in { url }
    payments.createConnectOnboardingLink.mockResolvedValueOnce(
      'https://connect.stripe.com/setup/test'
    );
    const onboardRes = await app.inject({
      method: 'POST',
      url: '/api/payments/connect/onboard',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        returnUrl: 'https://app.test/billing',
        refreshUrl: 'https://app.test/billing',
      }),
    });
    expect(onboardRes.statusCode).toBe(200);
  });

  it('create donation payment intent', async () => {
    payments.createDonationPaymentIntent.mockResolvedValueOnce({
      clientSecret: 'pi_test_secret',
      paymentIntentId: 'pi_test_123',
      amountCents: 5000,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/donation-intent',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donationId: '550e8400-e29b-41d4-a716-446655440000',
        amountCents: 5000,
        donorEmail: 'donor@test.com',
      }),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.clientSecret).toBe('pi_test_secret');
  });

  it('create ticket payment intent', async () => {
    payments.createTicketPaymentIntent.mockResolvedValueOnce({
      clientSecret: 'pi_ticket_secret',
      paymentIntentId: 'pi_ticket_123',
      amountCents: 7500,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/ticket-intent',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        attendeeId: '550e8400-e29b-41d4-a716-446655440001',
        eventId: '550e8400-e29b-41d4-a716-446655440002',
        ticketId: '550e8400-e29b-41d4-a716-446655440003',
        amountCents: 7500,
        buyerEmail: 'buyer@test.com',
        buyerName: 'Test Buyer',
      }),
    });
    expect(res.statusCode).toBe(201);
  });

  it('list payment records', async () => {
    payments.listPayments.mockResolvedValueOnce({
      data: [
        { id: 'pay-1', amount: 5000, status: 'succeeded', type: 'donation' },
        { id: 'pay-2', amount: 7500, status: 'succeeded', type: 'ticket' },
      ],
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments',
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });

  it('refund a payment', async () => {
    payments.refundPayment.mockResolvedValueOnce({
      id: 'refund-1',
      paymentRecordId: '550e8400-e29b-41d4-a716-446655440010',
      status: 'succeeded',
      amountCents: 5000,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/refund',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        paymentRecordId: '550e8400-e29b-41d4-a716-446655440010',
        reason: 'requested_by_customer',
      }),
    });
    expect(res.statusCode).toBe(200);
  });
});

// ===========================================================================
// Scenario 7: Subscription Billing
// Check subscription → create checkout → manage billing portal
// ===========================================================================
describe('Scenario: Subscription Billing', () => {
  it('get current subscription (free tier)', async () => {
    payments.getOrCreateSubscription.mockResolvedValueOnce({
      plan: 'free',
      status: 'active',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/billing/subscription',
      headers: authHeader(ownerToken()),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.plan).toBe('free');
  });

  it('create checkout session for upgrade', async () => {
    payments.createSubscriptionCheckout.mockResolvedValueOnce(
      'https://checkout.stripe.com/pay/test_session'
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/billing/checkout',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        plan: 'starter',
        successUrl: 'https://app.test/billing',
        cancelUrl: 'https://app.test/billing',
      }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.url).toContain('stripe.com');
  });

  it('open billing portal for managing subscription', async () => {
    payments.createCustomerPortalSession.mockResolvedValueOnce(
      'https://billing.stripe.com/portal/test'
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/billing/portal',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({ returnUrl: 'https://app.test/billing' }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.url).toContain('stripe.com');
  });
});

// ===========================================================================
// Scenario 8: Rapid Data Entry (stress simulation)
// Create many records in quick succession to verify no conflicts
// ===========================================================================
describe('Scenario: Rapid Data Entry', () => {
  it('create 10 contacts in rapid succession', async () => {
    for (let i = 0; i < 10; i++) {
      contacts.createContact.mockResolvedValueOnce({
        id: `rapid-donor-${i}`,
        organizationId: ORG_ID,
        firstName: `Donor${i}`,
      });
    }

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        app.inject({
          method: 'POST',
          url: '/api/contacts',
          headers: jsonHeaders(ownerToken()),
          body: JSON.stringify({ firstName: `Donor${i}`, donorStatus: 'prospect' }),
        })
      )
    );

    for (const res of results) {
      expect(res.statusCode).toBe(201);
    }
    expect(contacts.createContact).toHaveBeenCalledTimes(10);
  });

  it('parallel reads across all modules return 200', async () => {
    contacts.listContacts.mockResolvedValue({
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    donations.listDonations.mockResolvedValue({
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    campaigns.listCampaigns.mockResolvedValue({
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    events.listEvents.mockResolvedValue({
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    const results = await Promise.all([
      app.inject({ method: 'GET', url: '/api/contacts', headers: authHeader(ownerToken()) }),
      app.inject({ method: 'GET', url: '/api/donations', headers: authHeader(ownerToken()) }),
      app.inject({ method: 'GET', url: '/api/campaigns', headers: authHeader(ownerToken()) }),
      app.inject({ method: 'GET', url: '/api/events', headers: authHeader(ownerToken()) }),
      app.inject({ method: 'GET', url: '/api/contacts', headers: authHeader(adminToken()) }),
      app.inject({ method: 'GET', url: '/api/donations', headers: authHeader(memberToken()) }),
      app.inject({ method: 'GET', url: '/api/campaigns', headers: authHeader(viewerToken()) }),
    ]);

    for (const res of results) {
      expect(res.statusCode).toBe(200);
    }
  });
});

// ===========================================================================
// Scenario 9: Error Recovery
// Service failures mid-flow don't corrupt state for subsequent requests
// ===========================================================================
describe('Scenario: Error Recovery', () => {
  it('service error on donation create does not affect next donation create', async () => {
    // Reset the specific mock to clear any leftover implementations
    donations.createDonation.mockReset();
    donations.createDonation
      .mockRejectedValueOnce(new Error('Database connection lost'))
      .mockResolvedValueOnce({ id: 'don-recovered', organizationId: ORG_ID, amount: 5000 });

    const failRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'Fail',
        amount: 5000,
        date: '2026-02-18',
        paymentMethod: 'card',
      }),
    });
    expect(failRes.statusCode).toBe(500);

    const successRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: jsonHeaders(ownerToken()),
      body: JSON.stringify({
        donorName: 'Success',
        amount: 5000,
        date: '2026-02-18',
        paymentMethod: 'card',
      }),
    });
    expect(successRes.statusCode).toBe(201);
  });

  it('404 on get does not affect listing', async () => {
    contacts.getContact.mockReset();
    contacts.listContacts.mockReset();

    contacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const getRes = await app.inject({
      method: 'GET',
      url: '/api/contacts/550e8400-e29b-41d4-a716-446655440888',
      headers: authHeader(ownerToken()),
    });
    expect(getRes.statusCode).toBe(404);

    contacts.listContacts.mockResolvedValueOnce({
      data: [{ id: 'donor-ok', firstName: 'OK' }],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeader(ownerToken()),
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data).toHaveLength(1);
  });

  it('mixed success/failure across modules — each independent', async () => {
    contacts.createContact.mockReset();
    donations.createDonation.mockReset();
    campaigns.createCampaign.mockReset();

    contacts.createContact.mockResolvedValueOnce({ id: 'c-ok', organizationId: ORG_ID });
    donations.createDonation.mockRejectedValueOnce(new Error('DB error'));
    campaigns.createCampaign.mockResolvedValueOnce({
      id: 'camp-ok',
      organizationId: ORG_ID,
      name: 'OK',
    });

    const [contactRes, donationRes, campaignRes] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify({ firstName: 'OK', donorStatus: 'prospect' }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/donations',
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify({
          donorName: 'Fail',
          amount: 100,
          date: '2026-01-01',
          paymentMethod: 'card',
        }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/campaigns',
        headers: jsonHeaders(ownerToken()),
        body: JSON.stringify({ name: 'OK', slug: 'ok', status: 'draft' }),
      }),
    ]);

    expect(contactRes.statusCode).toBe(201);
    expect(donationRes.statusCode).toBe(500);
    expect(campaignRes.statusCode).toBe(201);
  });
});
