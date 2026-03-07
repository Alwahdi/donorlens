import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { db } from '../../../database/kysely.js';
import { env } from '../../../env.js';

const frontendUrl = () => env.FRONTEND_URL ?? 'http://localhost:3000';

function formatDate(d: Date | string | null): { date: string; time: string } {
  if (!d) return { date: 'TBD', time: '' };
  const dt = new Date(d);
  return {
    date: dt.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    time: dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  };
}

eventBus.subscribe(DomainEvents.EVENT_INVITATION_SENT, async (event) => {
  const {
    eventId,
    organizationId,
    invitations,
    eventName,
    startDate,
    venue,
    isVirtual,
    virtualUrl,
  } = event;

  const org = await db
    .selectFrom('organizations')
    .where('id', '=', organizationId)
    .select(['name'])
    .executeTakeFirst();

  const orgName = (org as any)?.name ?? 'Your Organization';
  const { date, time } = formatDate(startDate);

  logger.info(
    { eventId, count: invitations.length },
    'Queueing event-invitation emails'
  );

  for (const inv of invitations) {
    const rsvpUrl = `${frontendUrl()}/rsvp/${inv.rsvpToken}`;
    const inviteeName = [inv.firstName, inv.lastName].filter(Boolean).join(' ') || 'Friend';

    await queues.emails.add('send-email', {
      type: 'event-invitation',
      payload: {
        to: inv.email,
        inviteeName,
        eventName,
        organizationName: orgName,
        startDate: date,
        startTime: time,
        venue,
        isVirtual: isVirtual ?? false,
        virtualUrl: virtualUrl ?? undefined,
        customMessage: inv.customMessage ?? undefined,
        rsvpUrl,
      },
    });

    // Update invitation status to 'sent'
    await db
      .updateTable('event_invitations')
      .set({ status: 'sent', sent_at: new Date(), updated_at: new Date() })
      .where('id', '=', inv.id)
      .execute();
  }
});
