import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { eventBus } from '../../../bus.js';
import { DomainEvents } from '../../../domain-events.js';

vi.mock('../../../../jobs/queues.js', () => ({
  queues: { emails: { add: vi.fn() } },
}));

vi.mock('../../../../env.js', () => ({
  env: { FRONTEND_URL: 'https://app.test.com' },
}));

import { queues } from '../../../../jobs/queues.js';

describe('auth-email-handlers', () => {
  beforeAll(async () => {
    await import('../auth-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queues welcome email on user.registered', async () => {
    await eventBus.publish(DomainEvents.USER_REGISTERED, {
      userId: 'u1',
      email: 'alice@test.com',
      name: 'Alice',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'welcome',
      payload: {
        to: 'alice@test.com',
        name: 'Alice',
        loginUrl: 'https://app.test.com/login',
      },
    });
  });

  it('falls back to email prefix when name is missing', async () => {
    await eventBus.publish(DomainEvents.USER_REGISTERED, {
      userId: 'u2',
      email: 'bob@test.com',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'welcome',
      payload: expect.objectContaining({ name: 'bob' }),
    });
  });

  it('queues password-changed email on password.changed', async () => {
    await eventBus.publish(DomainEvents.PASSWORD_CHANGED, {
      userId: 'u1',
      email: 'alice@test.com',
      name: 'Alice',
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'password-changed',
      payload: { to: 'alice@test.com', name: 'Alice' },
    });
  });
});
