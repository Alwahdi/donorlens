import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';

export class EventTicketRepository {
  async findByEvent(eventId: string): Promise<any[]> {
    return db
      .selectFrom('event_tickets')
      .where('event_id', '=', eventId)
      .selectAll()
      .orderBy('sort_order', 'asc')
      .execute();
  }

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('event_tickets')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async create(data: any, userId: string): Promise<any> {
    const result = await db
      .insertInto('event_tickets')
      .values({ ...data, created_by: userId, updated_by: userId })
      .returningAll()
      .executeTakeFirstOrThrow();
    return result;
  }

  async update(id: string, data: any, userId: string): Promise<any | null> {
    const result = await db
      .updateTable('event_tickets')
      .set({ ...data, updated_by: userId })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async incrementSoldCount(id: string, delta: number): Promise<void> {
    if (delta < 0) {
      await db
        .updateTable('event_tickets')
        .set({ sold_count: sql`GREATEST(sold_count + ${delta}, 0)` } as any)
        .where('id', '=', id)
        .execute();
    } else {
      await db
        .updateTable('event_tickets')
        .set((eb: any) => ({ sold_count: eb('sold_count', '+', delta) }))
        .where('id', '=', id)
        .execute();
    }
  }

  async tryIncrementSoldCount(id: string, delta: number = 1): Promise<boolean> {
    const result = await db
      .updateTable('event_tickets')
      .set((eb: any) => ({ sold_count: eb('sold_count', '+', delta) }))
      .where('id', '=', id)
      .where(sql<boolean>`(capacity IS NULL OR sold_count + ${delta} <= capacity)`)
      .executeTakeFirst();
    return (result?.numUpdatedRows ?? 0n) > 0n;
  }

  async getRemainingCapacity(id: string): Promise<number | null> {
    const ticket = await this.findById(id);
    if (!ticket) return null;
    if (ticket.capacity == null) return null;
    return Math.max(0, ticket.capacity - (ticket.soldCount ?? 0));
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.deleteFrom('event_tickets').where('id', '=', id).executeTakeFirst();
    return (result?.numDeletedRows ?? 0n) > 0n;
  }

  async getSoldCount(id: string): Promise<number> {
    const ticket = await this.findById(id);
    return ticket?.soldCount ?? ticket?.sold_count ?? 0;
  }
}

export const eventTicketRepository = new EventTicketRepository();
