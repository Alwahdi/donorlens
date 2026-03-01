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

import { queues } from '../../../../jobs/queues.js';

describe('campaign-email-handlers', () => {
  beforeAll(async () => {
    await import('../campaign-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();

    mockQuery.mockResolvedValue({
      rows: [{ email: 'owner@test.com', org_name: 'Test Org' }],
    });
  });

  it('queues campaign-goal-reached email', async () => {
    await eventBus.publish(DomainEvents.CAMPAIGN_GOAL_REACHED, {
      campaignId: 'c1',
      organizationId: 'org1',
      data: { name: 'Annual Fund', goalAmount: 10000, raisedAmount: 10500 },
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'campaign-goal-reached',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        campaignName: 'Annual Fund',
        goalAmount: '$10,000.00',
        raisedAmount: '$10,500.00',
      }),
    });
  });

  it('queues campaign-completed email', async () => {
    await eventBus.publish(DomainEvents.CAMPAIGN_COMPLETED, {
      campaignId: 'c1',
      organizationId: 'org1',
      data: { name: 'Annual Fund', raisedAmount: 15000, donorCount: 42 },
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'campaign-completed',
      payload: expect.objectContaining({
        to: 'owner@test.com',
        campaignName: 'Annual Fund',
        totalRaised: '$15,000.00',
        donorCount: 42,
      }),
    });
  });

  it('does not queue email when org admin not found', async () => {
    mockQuery.mockResolvedValue({ rows: [] });

    await eventBus.publish(DomainEvents.CAMPAIGN_GOAL_REACHED, {
      campaignId: 'c1',
      organizationId: 'nonexistent',
      data: { name: 'Fund', goalAmount: 100, raisedAmount: 100 },
    });

    expect(queues.emails.add).not.toHaveBeenCalled();
  });
});
