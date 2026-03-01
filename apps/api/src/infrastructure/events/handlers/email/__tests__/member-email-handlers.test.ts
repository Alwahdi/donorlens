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

describe('member-email-handlers', () => {
  beforeAll(async () => {
    await import('../member-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();

    mockQuery.mockImplementation((sql: string) => {
      if (sql.includes('organizations')) {
        return Promise.resolve({ rows: [{ name: 'Test Org' }] });
      }
      if (sql.includes('users')) {
        return Promise.resolve({ rows: [{ email: 'member@test.com', first_name: 'John', last_name: 'Doe' }] });
      }
      return Promise.resolve({ rows: [] });
    });
  });

  it('queues member-invited email', async () => {
    await eventBus.publish(DomainEvents.MEMBER_INVITED, {
      organizationId: 'org1',
      email: 'new@test.com',
      role: 'admin',
      invitedByName: 'Alice',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'member-invited',
      payload: expect.objectContaining({
        to: 'new@test.com',
        inviterName: 'Alice',
        role: 'admin',
      }),
    });
  });

  it('queues member-role-changed email', async () => {
    await eventBus.publish(DomainEvents.MEMBER_ROLE_CHANGED, {
      organizationId: 'org1',
      userId: 'u1',
      oldRole: 'member',
      newRole: 'admin',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'member-role-changed',
      payload: expect.objectContaining({
        to: 'member@test.com',
        oldRole: 'member',
        newRole: 'admin',
      }),
    });
  });

  it('queues member-removed email', async () => {
    await eventBus.publish(DomainEvents.MEMBER_REMOVED, {
      organizationId: 'org1',
      userId: 'u1',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'member-removed',
      payload: expect.objectContaining({
        to: 'member@test.com',
        memberName: 'John Doe',
      }),
    });
  });

  it('does not queue email when user not found', async () => {
    mockQuery.mockImplementation((sql: string) => {
      if (sql.includes('organizations')) return Promise.resolve({ rows: [{ name: 'Test Org' }] });
      return Promise.resolve({ rows: [] });
    });

    await eventBus.publish(DomainEvents.MEMBER_REMOVED, {
      organizationId: 'org1',
      userId: 'nonexistent',
    });

    expect(queues.emails.add).not.toHaveBeenCalled();
  });
});
