import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { eventBus } from '../../../bus.js';
import { DomainEvents } from '../../../domain-events.js';

const mockQuery = vi.fn();

vi.mock('../../../../jobs/queues.js', () => ({
  queues: { emails: { add: vi.fn() } },
}));

vi.mock('../../../../database/client.js', () => ({
  pool: { query: (...args: any[]) => mockQuery(...args) },
}));

vi.mock('../../../../env.js', () => ({
  env: { FRONTEND_URL: 'https://app.test.com', SENDGRID_FROM_EMAIL: 'admin@test.com' },
}));

import { queues } from '../../../../jobs/queues.js';

describe('onboarding-email-handlers', () => {
  beforeAll(async () => {
    await import('../onboarding-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();

    mockQuery.mockImplementation((sql: string) => {
      if (sql.includes('organizations')) {
        return Promise.resolve({ rows: [{ email: 'org@test.com', name: 'Test Org' }] });
      }
      if (sql.includes('platform_admins')) {
        return Promise.resolve({ rows: [{ email: 'admin@test.com' }] });
      }
      return Promise.resolve({ rows: [] });
    });
  });

  it('queues admin email on verification submitted', async () => {
    await eventBus.publish(DomainEvents.ONBOARDING_SUBMITTED, {
      organizationId: 'org1',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'verification-submitted-admin',
      payload: expect.objectContaining({
        to: 'admin@test.com',
        organizationName: 'Test Org',
        organizationId: 'org1',
      }),
    });
  });

  it('queues approved email on verification approved', async () => {
    await eventBus.publish(DomainEvents.ONBOARDING_APPROVED, {
      organizationId: 'org1',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'verification-approved',
      payload: expect.objectContaining({
        to: 'org@test.com',
        organizationName: 'Test Org',
        dashboardUrl: 'https://app.test.com/dashboard',
      }),
    });
  });

  it('queues rejected email on verification rejected', async () => {
    await eventBus.publish(DomainEvents.ONBOARDING_REJECTED, {
      organizationId: 'org1',
      rejectionReason: 'Missing EIN',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'verification-rejected',
      payload: expect.objectContaining({
        to: 'org@test.com',
        reason: 'Missing EIN',
      }),
    });
  });

  it('queues info-requested email on info requested', async () => {
    await eventBus.publish(DomainEvents.ONBOARDING_INFO_REQUESTED, {
      organizationId: 'org1',
      notes: 'Please upload board minutes',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'verification-info-requested',
      payload: expect.objectContaining({
        to: 'org@test.com',
        notes: 'Please upload board minutes',
      }),
    });
  });

  it('does not queue email when org not found', async () => {
    mockQuery.mockResolvedValue({ rows: [] });

    await eventBus.publish(DomainEvents.ONBOARDING_APPROVED, {
      organizationId: 'nonexistent',
    });

    expect(queues.emails.add).not.toHaveBeenCalled();
  });
});
