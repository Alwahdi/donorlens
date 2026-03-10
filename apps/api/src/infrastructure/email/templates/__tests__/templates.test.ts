import { describe, it, expect } from 'vitest';
import { render } from '@react-email/render';
import { WelcomeEmail } from '../WelcomeEmail.js';
import { DonationReceiptEmail } from '../DonationReceiptEmail.js';
import { PasswordChangedEmail } from '../PasswordChangedEmail.js';
import { VerificationApprovedEmail } from '../VerificationApprovedEmail.js';
import { VerificationRejectedEmail } from '../VerificationRejectedEmail.js';
import { VerificationInfoRequestedEmail } from '../VerificationInfoRequestedEmail.js';
import { VerificationSubmittedAdminEmail } from '../VerificationSubmittedAdminEmail.js';
import { PaymentFailedEmail } from '../PaymentFailedEmail.js';
import { RecurringDonationFailedEmail } from '../RecurringDonationFailedEmail.js';
import { RecurringDonationCanceledEmail } from '../RecurringDonationCanceledEmail.js';
import { RefundIssuedEmail } from '../RefundIssuedEmail.js';
import { EventRegistrationEmail } from '../EventRegistrationEmail.js';
import { EventAttendeeCanceledEmail } from '../EventAttendeeCanceledEmail.js';
import { EventReminderEmail } from '../EventReminderEmail.js';
import { EventUpdatedEmail } from '../EventUpdatedEmail.js';
import { EventCanceledEmail } from '../EventCanceledEmail.js';
import { MemberInvitedEmail } from '../MemberInvitedEmail.js';
import { MemberRoleChangedEmail } from '../MemberRoleChangedEmail.js';
import { MemberRemovedEmail } from '../MemberRemovedEmail.js';
import { SubscriptionPaymentFailedEmail } from '../SubscriptionPaymentFailedEmail.js';
import { SubscriptionCreatedEmail } from '../SubscriptionCreatedEmail.js';
import { SubscriptionCanceledEmail } from '../SubscriptionCanceledEmail.js';
import { StripeConnectActivatedEmail } from '../StripeConnectActivatedEmail.js';
import { CampaignGoalReachedEmail } from '../CampaignGoalReachedEmail.js';
import { CampaignCompletedEmail } from '../CampaignCompletedEmail.js';
import { CampaignNewDonationEmail } from '../CampaignNewDonationEmail.js';
import { WeeklyDigestEmail } from '../WeeklyDigestEmail.js';
import { MonthlyReportEmail } from '../MonthlyReportEmail.js';
import { DonorMilestoneEmail } from '../DonorMilestoneEmail.js';
import { PostEventFollowupEmail } from '../PostEventFollowupEmail.js';
import { YearEndTaxReceiptEmail } from '../YearEndTaxReceiptEmail.js';

async function renderHtml(component: any): Promise<string> {
  return render(component);
}

describe('Email templates render correctly', () => {
  it('WelcomeEmail renders with name and login URL', async () => {
    const html = await renderHtml(
      WelcomeEmail({ name: 'Alice', loginUrl: 'https://app.test.com/login' })
    );
    expect(html).toContain('Alice');
    expect(html).toContain('Get Started');
    expect(html).toContain('https://app.test.com/login');
  });

  it('DonationReceiptEmail renders with amount and receipt number', async () => {
    const html = await renderHtml(
      DonationReceiptEmail({
        donorName: 'Bob',
        amount: '$100.00',
        date: 'January 1, 2026',
        receiptNumber: 'RCP-202601-ABC12345',
        organizationName: 'Test Org',
      })
    );
    expect(html).toContain('$100.00');
    expect(html).toContain('RCP-202601-ABC12345');
    expect(html).toContain('Bob');
  });

  it('DonationReceiptEmail renders recurring frequency when provided', async () => {
    const html = await renderHtml(
      DonationReceiptEmail({
        donorName: 'Bob',
        amount: '$50.00',
        date: 'Feb 1, 2026',
        receiptNumber: 'RCP-1',
        organizationName: 'Org',
        isRecurring: true,
        recurringFrequency: 'monthly',
      })
    );
    expect(html).toContain('Monthly');
    expect(html).toContain('recurring');
  });

  it('PasswordChangedEmail renders security warning', async () => {
    const html = await renderHtml(PasswordChangedEmail({ name: 'Alice' }));
    expect(html).toContain('Password Changed');
    expect(html).toContain('Alice');
  });

  it('VerificationApprovedEmail renders success message', async () => {
    const html = await renderHtml(
      VerificationApprovedEmail({
        organizationName: 'Test Org',
        dashboardUrl: 'https://app.test.com/dashboard',
      })
    );
    expect(html).toContain('Verified');
    expect(html).toContain('Test Org');
  });

  it('VerificationRejectedEmail renders reason and resubmit CTA', async () => {
    const html = await renderHtml(
      VerificationRejectedEmail({
        organizationName: 'Test Org',
        reason: 'Missing EIN',
        resubmitUrl: 'https://app.test.com/onboarding',
      })
    );
    expect(html).toContain('Missing EIN');
    expect(html).toContain('Resubmit');
  });

  it('VerificationInfoRequestedEmail renders notes', async () => {
    const html = await renderHtml(
      VerificationInfoRequestedEmail({
        organizationName: 'Test Org',
        notes: 'Upload docs',
        onboardingUrl: 'https://app.test.com/onboarding',
      })
    );
    expect(html).toContain('Upload docs');
  });

  it('VerificationSubmittedAdminEmail renders org name and ID', async () => {
    const html = await renderHtml(
      VerificationSubmittedAdminEmail({
        organizationName: 'Test Org',
        organizationId: 'org-123',
        reviewUrl: 'https://app.test.com/admin',
      })
    );
    expect(html).toContain('Test Org');
    expect(html).toContain('org-123');
  });

  it('PaymentFailedEmail renders error', async () => {
    const html = await renderHtml(
      PaymentFailedEmail({
        donorName: 'Bob',
        amount: '$50.00',
        organizationName: 'Org',
        failureReason: 'Card declined',
      })
    );
    expect(html).toContain('Card declined');
  });

  it('RecurringDonationFailedEmail renders update CTA', async () => {
    const html = await renderHtml(
      RecurringDonationFailedEmail({
        donorName: 'Bob',
        amount: '$25.00',
        organizationName: 'Org',
        updatePaymentUrl: 'https://pay.test',
      })
    );
    expect(html).toContain('Update Payment Method');
  });

  it('RecurringDonationCanceledEmail renders confirmation', async () => {
    const html = await renderHtml(
      RecurringDonationCanceledEmail({ donorName: 'Bob', organizationName: 'Org' })
    );
    expect(html).toContain('canceled');
  });

  it('RefundIssuedEmail renders amount', async () => {
    const html = await renderHtml(
      RefundIssuedEmail({ donorName: 'Bob', amount: '$30.00', organizationName: 'Org' })
    );
    expect(html).toContain('$30.00');
  });

  it('EventRegistrationEmail renders event details', async () => {
    const html = await renderHtml(
      EventRegistrationEmail({
        attendeeName: 'Jane',
        eventName: 'Gala',
        startDate: 'March 1',
        venue: 'Hall',
        isVirtual: false,
      })
    );
    expect(html).toContain('Gala');
    expect(html).toContain('Hall');
  });

  it('EventAttendeeCanceledEmail renders event name', async () => {
    const html = await renderHtml(
      EventAttendeeCanceledEmail({ attendeeName: 'Jane', eventName: 'Gala' })
    );
    expect(html).toContain('Gala');
    expect(html).toContain('Canceled');
  });

  it('EventReminderEmail renders reminder', async () => {
    const html = await renderHtml(
      EventReminderEmail({
        attendeeName: 'Jane',
        eventName: 'Gala',
        startDate: 'March 1',
        venue: 'Hall',
        isVirtual: false,
      })
    );
    expect(html).toContain('Reminder');
    expect(html).toContain('Gala');
  });

  it('EventUpdatedEmail renders changes', async () => {
    const html = await renderHtml(
      EventUpdatedEmail({
        attendeeName: 'Jane',
        eventName: 'Gala',
        changes: 'date/time',
        startDate: 'March 2',
        venue: 'New Hall',
      })
    );
    expect(html).toContain('date/time');
  });

  it('EventCanceledEmail renders cancellation notice', async () => {
    const html = await renderHtml(
      EventCanceledEmail({ attendeeName: 'Jane', eventName: 'Gala', organizationName: 'Org' })
    );
    expect(html).toContain('Canceled');
    expect(html).toContain('refund');
  });

  it('MemberInvitedEmail renders invitation', async () => {
    const html = await renderHtml(
      MemberInvitedEmail({
        inviterName: 'Alice',
        organizationName: 'Org',
        role: 'admin',
        inviteUrl: 'https://app.test.com/login',
      })
    );
    expect(html).toContain('Invited');
    expect(html).toContain('admin');
  });

  it('MemberRoleChangedEmail renders old and new roles', async () => {
    const html = await renderHtml(
      MemberRoleChangedEmail({
        memberName: 'Bob',
        organizationName: 'Org',
        oldRole: 'member',
        newRole: 'admin',
      })
    );
    expect(html).toContain('member');
    expect(html).toContain('admin');
  });

  it('MemberRemovedEmail renders removal notice', async () => {
    const html = await renderHtml(
      MemberRemovedEmail({ memberName: 'Bob', organizationName: 'Org' })
    );
    expect(html).toContain('removed');
    expect(html).toContain('Org');
  });

  it('SubscriptionPaymentFailedEmail renders plan info', async () => {
    const html = await renderHtml(
      SubscriptionPaymentFailedEmail({
        organizationName: 'Org',
        plan: 'pro',
        updatePaymentUrl: 'https://pay.test',
      })
    );
    expect(html).toContain('pro');
    expect(html).toContain('Update Payment');
  });

  it('SubscriptionCreatedEmail renders plan', async () => {
    const html = await renderHtml(
      SubscriptionCreatedEmail({ organizationName: 'Org', plan: 'pro' })
    );
    expect(html).toContain('pro');
    expect(html).toContain('Activated');
  });

  it('SubscriptionCanceledEmail renders active until', async () => {
    const html = await renderHtml(
      SubscriptionCanceledEmail({
        organizationName: 'Org',
        plan: 'pro',
        activeUntil: 'March 1, 2026',
      })
    );
    expect(html).toContain('March 1, 2026');
  });

  it('StripeConnectActivatedEmail renders live message', async () => {
    const html = await renderHtml(StripeConnectActivatedEmail({ organizationName: 'Org' }));
    expect(html).toContain('live');
    expect(html).toContain('Org');
  });

  it('CampaignGoalReachedEmail renders goal and raised amounts', async () => {
    const html = await renderHtml(
      CampaignGoalReachedEmail({
        organizationName: 'Org',
        campaignName: 'Fund',
        goalAmount: '$10,000',
        raisedAmount: '$10,500',
      })
    );
    expect(html).toContain('$10,000');
    expect(html).toContain('$10,500');
  });

  it('CampaignCompletedEmail renders summary', async () => {
    const html = await renderHtml(
      CampaignCompletedEmail({
        organizationName: 'Org',
        campaignName: 'Fund',
        totalRaised: '$15,000',
        donorCount: 42,
      })
    );
    expect(html).toContain('$15,000');
    expect(html).toContain('42');
  });

  it('CampaignNewDonationEmail renders donor and amount', async () => {
    const html = await renderHtml(
      CampaignNewDonationEmail({
        organizationName: 'Org',
        campaignName: 'Fund',
        donorName: 'Bob',
        amount: '$100',
      })
    );
    expect(html).toContain('Bob');
    expect(html).toContain('$100');
  });

  it('WeeklyDigestEmail renders stats', async () => {
    const html = await renderHtml(
      WeeklyDigestEmail({
        organizationName: 'Org',
        donationCount: 5,
        donationTotal: '$500',
        newDonorCount: 2,
        upcomingEvents: [{ name: 'Gala', date: 'March 1' }],
        periodStart: 'Feb 10',
        periodEnd: 'Feb 17',
      })
    );
    expect(html).toContain('$500');
    expect(html).toContain('Gala');
  });

  it('MonthlyReportEmail renders monthly data', async () => {
    const html = await renderHtml(
      MonthlyReportEmail({
        organizationName: 'Org',
        donationCount: 10,
        donationTotal: '$2,000',
        newDonorCount: 3,
        topDonors: [{ name: 'Alice', total: '$500' }],
        month: 'January',
        year: '2026',
        previousMonthTotal: '$1,500',
      })
    );
    expect(html).toContain('January');
    expect(html).toContain('$2,000');
    expect(html).toContain('Alice');
  });

  it('DonorMilestoneEmail renders milestone amount', async () => {
    const html = await renderHtml(
      DonorMilestoneEmail({
        donorName: 'Bob',
        organizationName: 'Org',
        milestoneAmount: '$1,000',
        lifetimeTotal: '$1,050',
      })
    );
    expect(html).toContain('$1,000');
    expect(html).toContain('Milestone');
  });

  it('PostEventFollowupEmail renders event name', async () => {
    const html = await renderHtml(
      PostEventFollowupEmail({ attendeeName: 'Jane', eventName: 'Gala', organizationName: 'Org' })
    );
    expect(html).toContain('Gala');
    expect(html).toContain('Thank You');
  });

  it('YearEndTaxReceiptEmail renders year and total', async () => {
    const html = await renderHtml(
      YearEndTaxReceiptEmail({
        donorName: 'Bob',
        organizationName: 'Org',
        year: '2025',
        totalGiven: '$5,000',
        donations: [{ date: 'Jan 1', amount: '$100', receiptNumber: 'RCP-1' }],
        taxEin: '12-3456789',
      })
    );
    expect(html).toContain('2025');
    expect(html).toContain('$5,000');
    expect(html).toContain('12-3456789');
  });
});
