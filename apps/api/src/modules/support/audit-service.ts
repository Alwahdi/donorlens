import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';

export const auditService = {
  async log(
    ticketId: string,
    adminUserId: string,
    action: string,
    oldValue?: string | null,
    newValue?: string | null
  ) {
    const [entry] = await db
      .insertInto('supportAuditLog')
      .values({
        id: randomUUID(),
        ticket_id: ticketId,
        admin_user_id: adminUserId,
        action,
        old_value: oldValue ?? null,
        new_value: newValue ?? null,
        created_at: new Date(),
      })
      .returningAll()
      .execute();
    return entry;
  },

  async getTicketAuditLog(ticketId: string) {
    return db
      .selectFrom('supportAuditLog')
      .selectAll()
      .where('ticket_id', '=', ticketId)
      .orderBy('created_at', 'desc')
      .execute();
  },
};
