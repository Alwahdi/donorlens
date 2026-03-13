import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';

export const csatService = {
  async submitSurvey(ticketId: string, userId: string, rating: number, comment?: string) {
    try {
      const [survey] = await db
        .insertInto('supportSatisfactionSurveys')
        .values({
          id: randomUUID(),
          ticket_id: ticketId,
          user_id: userId,
          rating,
          comment: comment ?? null,
          created_at: new Date(),
        })
        .returningAll()
        .execute();
      return survey;
    } catch (err: any) {
      if (err.code === '23505') {
        throw new ConflictError('Survey already submitted for this ticket');
      }
      throw err;
    }
  },

  async getSurveyForTicket(ticketId: string) {
    return db
      .selectFrom('supportSatisfactionSurveys')
      .selectAll()
      .where('ticket_id', '=', ticketId)
      .executeTakeFirst();
  },

  async getAggregateStats() {
    const surveys = await db
      .selectFrom('supportSatisfactionSurveys')
      .select((eb) => [
        eb.fn.avg<number>('rating').as('avgRating'),
        eb.fn.countAll().as('totalSurveys'),
      ])
      .executeTakeFirst();

    const distribution = await db
      .selectFrom('supportSatisfactionSurveys')
      .select(['rating'])
      .select((eb) => eb.fn.countAll().as('count'))
      .groupBy('rating')
      .orderBy('rating', 'asc')
      .execute();

    const totalTickets = await db
      .selectFrom('supportTickets')
      .select((eb) => eb.fn.countAll().as('count'))
      .where('status', 'in', ['resolved', 'closed'])
      .executeTakeFirst();

    const totalSurveys = Number(surveys?.totalSurveys ?? 0);
    const totalResolved = Number(totalTickets?.count ?? 0);

    const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of distribution) {
      ratingDistribution[Number(row.rating)] = Number(row.count);
    }

    return {
      avgRating: surveys?.avgRating ? Number(Number(surveys.avgRating).toFixed(2)) : null,
      totalSurveys,
      responseRate:
        totalResolved > 0 ? Number(((totalSurveys / totalResolved) * 100).toFixed(1)) : 0,
      distribution: ratingDistribution,
    };
  },
};

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}
