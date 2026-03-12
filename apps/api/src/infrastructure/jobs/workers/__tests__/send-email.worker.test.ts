import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const { mockSend, mockRender, mockProcess, mockLogger } = vi.hoisted(() => ({
  mockSend: vi.fn(),
  mockRender: vi.fn(),
  mockProcess: vi.fn(),
  mockLogger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@react-email/render', () => ({ render: mockRender }));
vi.mock('../../../email/sendgrid.js', () => ({ emailService: { send: mockSend } }));
vi.mock('../../queues.js', () => ({
  queues: { emails: { process: mockProcess } },
}));
vi.mock('../../../observability/logger.js', () => ({ logger: mockLogger }));

describe('send-email worker', () => {
  let processor: (job: any) => Promise<void>;

  beforeAll(async () => {
    await import('../send-email.worker.js');
    processor = mockProcess.mock.calls[0][1];
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockRender.mockResolvedValue('<html>rendered</html>');
    mockSend.mockResolvedValue(undefined);
  });

  function makeJob(type: string, payload: Record<string, any>) {
    return { id: `job-${type}`, data: { type, payload } };
  }

  // ── Donation/Payment emails ───────────────────────────────────────────

  it('processes donation-receipt', async () => {
    await processor(
      makeJob('donation-receipt', {
        to: 'donor@test.com',
        donorName: 'Jane',
        amount: '$100',
        date: '2026-01-01',
        receiptNumber: 'R-001',
        organizationName: 'TestOrg',
      })
    );
    expect(mockRender).toHaveBeenCalled();
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'donor@test.com',
        subject: expect.stringContaining('Donation receipt'),
        html: '<html>rendered</html>',
      })
    );
  });

  it('processes welcome', async () => {
    await processor(
      makeJob('welcome', {
        to: 'user@test.com',
        name: 'John',
        loginUrl: 'http://localhost/login',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@test.com',
        subject: expect.stringContaining('Welcome'),
      })
    );
  });

  it('processes password-changed', async () => {
    await processor(
      makeJob('password-changed', {
        to: 'user@test.com',
        name: 'John',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@test.com',
        subject: 'Your password has been changed',
      })
    );
  });

  it('processes payment-failed', async () => {
    await processor(
      makeJob('payment-failed', {
        to: 'donor@test.com',
        donorName: 'Jane',
        amount: '$50',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'donor@test.com',
        subject: 'Payment failed',
      })
    );
  });

  it('processes recurring-donation-failed', async () => {
    await processor(
      makeJob('recurring-donation-failed', {
        to: 'donor@test.com',
        donorName: 'Jane',
        amount: '$25',
        organizationName: 'TestOrg',
        updatePaymentUrl: 'http://localhost/update',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Recurring donation payment failed',
      })
    );
  });

  it('processes recurring-donation-canceled', async () => {
    await processor(
      makeJob('recurring-donation-canceled', {
        to: 'donor@test.com',
        donorName: 'Jane',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Recurring donation canceled',
      })
    );
  });

  it('processes refund-issued', async () => {
    await processor(
      makeJob('refund-issued', {
        to: 'donor@test.com',
        donorName: 'Jane',
        amount: '$30',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Refund issued'),
      })
    );
  });

  // ── Event emails ──────────────────────────────────────────────────────

  it('processes event-registration', async () => {
    await processor(
      makeJob('event-registration', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
        startDate: '2026-03-01',
        venue: 'Hall',
        isVirtual: false,
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('registered'),
      })
    );
  });

  it('processes event-attendee-canceled', async () => {
    await processor(
      makeJob('event-attendee-canceled', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('canceled'),
      })
    );
  });

  it('processes event-reminder', async () => {
    await processor(
      makeJob('event-reminder', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
        startDate: '2026-03-01',
        venue: 'Hall',
        isVirtual: false,
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Reminder'),
      })
    );
  });

  it('processes event-updated', async () => {
    await processor(
      makeJob('event-updated', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
        changes: 'Date changed',
        startDate: '2026-04-01',
        venue: 'New Hall',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Event updated'),
      })
    );
  });

  it('processes event-canceled', async () => {
    await processor(
      makeJob('event-canceled', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Event canceled'),
      })
    );
  });

  // ── Team emails ───────────────────────────────────────────────────────

  it('processes member-invited', async () => {
    await processor(
      makeJob('member-invited', {
        to: 'm@test.com',
        inviterName: 'Admin',
        organizationName: 'TestOrg',
        role: 'member',
        inviteUrl: 'http://localhost/invite',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('invited'),
      })
    );
  });

  it('processes member-role-changed', async () => {
    await processor(
      makeJob('member-role-changed', {
        to: 'm@test.com',
        memberName: 'Bob',
        organizationName: 'TestOrg',
        oldRole: 'member',
        newRole: 'admin',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('role has changed'),
      })
    );
  });

  it('processes member-removed', async () => {
    await processor(
      makeJob('member-removed', {
        to: 'm@test.com',
        memberName: 'Bob',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('removed'),
      })
    );
  });

  // ── Verification emails ───────────────────────────────────────────────

  it('processes verification-approved', async () => {
    await processor(
      makeJob('verification-approved', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        dashboardUrl: 'http://localhost/dashboard',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('verified'),
      })
    );
  });

  it('processes verification-rejected', async () => {
    await processor(
      makeJob('verification-rejected', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        reason: 'Incomplete',
        resubmitUrl: 'http://localhost/resubmit',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Verification update'),
      })
    );
  });

  it('processes verification-info-requested', async () => {
    await processor(
      makeJob('verification-info-requested', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        notes: 'Need EIN',
        onboardingUrl: 'http://localhost/onboarding',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Additional information'),
      })
    );
  });

  it('processes verification-submitted-admin', async () => {
    await processor(
      makeJob('verification-submitted-admin', {
        to: 'admin@test.com',
        organizationName: 'TestOrg',
        organizationId: 'org-1',
        reviewUrl: 'http://localhost/review',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('New verification request'),
      })
    );
  });

  // ── Subscription emails ───────────────────────────────────────────────

  it('processes subscription-payment-failed', async () => {
    await processor(
      makeJob('subscription-payment-failed', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        plan: 'Pro',
        updatePaymentUrl: 'http://localhost/billing',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Payment failed'),
      })
    );
  });

  it('processes subscription-created', async () => {
    await processor(
      makeJob('subscription-created', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        plan: 'Pro',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Pro plan is active'),
      })
    );
  });

  it('processes subscription-canceled', async () => {
    await processor(
      makeJob('subscription-canceled', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        plan: 'Pro',
        activeUntil: '2026-12-31',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('canceled'),
      })
    );
  });

  it('processes stripe-connect-activated', async () => {
    await processor(
      makeJob('stripe-connect-activated', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Payments are now live!',
      })
    );
  });

  // ── Campaign emails ───────────────────────────────────────────────────

  it('processes campaign-goal-reached', async () => {
    await processor(
      makeJob('campaign-goal-reached', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        campaignName: 'Spring',
        goalAmount: '$10000',
        raisedAmount: '$10500',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Goal reached'),
      })
    );
  });

  it('processes campaign-completed', async () => {
    await processor(
      makeJob('campaign-completed', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        campaignName: 'Spring',
        totalRaised: '$15000',
        donorCount: 200,
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Campaign completed'),
      })
    );
  });

  it('processes campaign-new-donation', async () => {
    await processor(
      makeJob('campaign-new-donation', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        campaignName: 'Spring',
        donorName: 'Jane',
        amount: '$100',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('New donation'),
      })
    );
  });

  // ── Digest/Report emails ──────────────────────────────────────────────

  it('processes weekly-digest', async () => {
    await processor(
      makeJob('weekly-digest', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        donationCount: 10,
        donationTotal: '$1000',
        newDonorCount: 3,
        upcomingEvents: [],
        periodStart: '2026-01-01',
        periodEnd: '2026-01-07',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Weekly digest'),
      })
    );
  });

  it('processes monthly-report', async () => {
    await processor(
      makeJob('monthly-report', {
        to: 'o@test.com',
        organizationName: 'TestOrg',
        donationCount: 40,
        donationTotal: '$5000',
        newDonorCount: 12,
        topDonors: [],
        month: 'January',
        year: '2026',
        previousMonthTotal: '$4000',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Monthly report'),
      })
    );
  });

  it('processes donor-milestone', async () => {
    await processor(
      makeJob('donor-milestone', {
        to: 'donor@test.com',
        donorName: 'Jane',
        organizationName: 'TestOrg',
        milestoneAmount: '$1,000',
        lifetimeTotal: '$1,200',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('$1,000'),
      })
    );
  });

  it('processes post-event-followup', async () => {
    await processor(
      makeJob('post-event-followup', {
        to: 'a@test.com',
        attendeeName: 'Bob',
        eventName: 'Gala',
        organizationName: 'TestOrg',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Thanks for attending'),
      })
    );
  });

  it('processes year-end-tax-receipt', async () => {
    await processor(
      makeJob('year-end-tax-receipt', {
        to: 'donor@test.com',
        donorName: 'Jane',
        organizationName: 'TestOrg',
        year: '2025',
        totalGiven: '$5,000',
        donations: [{ date: '2025-06-15', amount: '$5,000', receiptNumber: 'R-100' }],
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('2025 Giving Summary'),
      })
    );
  });

  // ── Unsubscribe header ────────────────────────────────────────────────

  it('passes listUnsubscribe for donor-facing emails', async () => {
    await processor(
      makeJob('donation-receipt', {
        to: 'donor@test.com',
        donorName: 'Jane',
        amount: '$100',
        date: '2026-01-01',
        receiptNumber: 'R-001',
        organizationName: 'TestOrg',
        unsubscribeUrl: 'https://donorlens.ai/unsubscribe/abc',
      })
    );
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        listUnsubscribe: 'https://donorlens.ai/unsubscribe/abc',
      })
    );
  });

  // ── Error handling ────────────────────────────────────────────────────

  it('propagates errors from emailService.send', async () => {
    mockSend.mockRejectedValueOnce(new Error('SendGrid down'));
    await expect(
      processor(makeJob('welcome', { to: 'u@test.com', name: 'X', loginUrl: 'http://localhost' }))
    ).rejects.toThrow('SendGrid down');
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'welcome' }),
      'Email job failed'
    );
  });
});
