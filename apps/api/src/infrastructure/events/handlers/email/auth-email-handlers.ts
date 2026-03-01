import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { env } from '../../../env.js';

eventBus.subscribe(DomainEvents.USER_REGISTERED, async (event) => {
  const { userId, email, name } = event;
  logger.info({ userId }, 'Queueing welcome email');

  const loginUrl = `${env.FRONTEND_URL ?? 'http://localhost:3000'}/login`;
  await queues.emails.add('send-email', {
    type: 'welcome',
    payload: { to: email, name: name ?? email.split('@')[0], loginUrl },
  });
});

eventBus.subscribe(DomainEvents.PASSWORD_CHANGED, async (event) => {
  const { userId, email, name } = event;
  logger.info({ userId }, 'Queueing password-changed email');

  await queues.emails.add('send-email', {
    type: 'password-changed',
    payload: { to: email, name: name ?? email.split('@')[0] },
  });
});
