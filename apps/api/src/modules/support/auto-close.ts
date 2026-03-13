import { db } from '../../infrastructure/database/index.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { logger } from '../../infrastructure/observability/index.js';

export async function autoCloseResolvedTickets() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const tickets = await db
    .selectFrom('supportTickets')
    .selectAll()
    .where('status', '=', 'resolved')
    .where('resolved_at', '<=', sevenDaysAgo)
    .execute();

  for (const ticket of tickets) {
    await db
      .updateTable('supportTickets')
      .set({ status: 'closed', updated_at: new Date() })
      .where('id', '=', ticket.id)
      .execute();

    const orgId = ticket.organization_id;
    const userId = ticket.user_id;

    eventBus.publish(DomainEvents.SUPPORT_TICKET_STATUS_CHANGED, {
      organizationId: orgId,
      userId: userId,
      ticketTitle: ticket.title,
      oldStatus: 'resolved',
      newStatus: 'closed',
    });

    logger.info({ ticketId: ticket.id }, 'Auto-closed resolved ticket');
  }

  return tickets.length;
}
