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
  env: { FRONTEND_URL: 'https://app.test.com' },
}));

import { queues } from '../../../../jobs/queues.js';

describe('billing-email-handlers', () => {
  beforeAll(async () => {
    await import('../billing-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();

    mockQuery.mockResolvedValue({
      rows: [{ email: 'owner@test.com', org_name: 'Test Org' }],
    });
  });

  it('queues subscription-payment-failed email', async () => {
    await eventBus.publish(DomainEvents.SUBSCRIPTION_PAYMENT_FAILED, {
      organizationId: 'org1',
      plan: 'pro',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'subscription-payment-failed',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        plan: 'pro',
      }),
    });
  });

  it('queues subscription-created email', async () => {
    await eventBus.publish(DomainEvents.SUBSCRIPTION_CREATED, {
      organizationId: 'org1',
      plan: 'pro',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'subscription-created',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        plan: 'pro',
      }),
    });
  });

  it('queues subscription-canceled email', async () => {
    await eventBus.publish(DomainEvents.SUBSCRIPTION_CANCELED, {
      organizationId: 'org1',
      plan: 'pro',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'subscription-canceled',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        plan: 'pro',
      }),
    });
  });

  it('queues stripe-connect-activated email', async () => {
    await eventBus.publish(DomainEvents.STRIPE_CONNECT_ACTIVATED, {
      organizationId: 'org1',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'stripe-connect-activated',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        organizationName: 'Test Org',
      }),
    });
  });

  it('does not queue email when org admin not found', async () => {
    mockQuery.mockResolvedValue({ rows: [] });

    await eventBus.publish(DomainEvents.SUBSCRIPTION_CREATED, {
      organizationId: 'nonexistent',
      plan: 'pro',
    });

    expect(queues.emails.add).not.toHaveBeenCalled();
  });
});
