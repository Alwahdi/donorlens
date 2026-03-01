import { db } from '../../../infrastructure/database/kysely.js';
import type { CampaignSendStatus } from '../types.js';

export class CampaignSendRepository {
  async createMany(
    sends: Array<{ campaign_id: string; contact_id: string; email: string }>
  ): Promise<void> {
    if (sends.length === 0) return;
    await db
      .insertInto('email_campaign_sends' as any)
      .values(sends as any)
      .execute();
  }

  async findByCampaign(campaignId: string, page = 1, limit = 50): Promise<any[]> {
    const offset = (page - 1) * limit;
    return db
      .selectFrom('email_campaign_sends' as any)
      .where('campaign_id', '=', campaignId)
      .selectAll()
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();
  }

  async updateStatus(
    id: string,
    status: CampaignSendStatus,
    extra?: Record<string, any>
  ): Promise<void> {
    await db
      .updateTable('email_campaign_sends' as any)
      .set({ status, ...extra } as any)
      .where('id', '=', id)
      .execute();
  }

  async findBySendGridId(messageId: string): Promise<any | null> {
    const result = await db
      .selectFrom('email_campaign_sends' as any)
      .where('sendgrid_message_id', '=', messageId)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findByContactAndOrg(contactId: string, organizationId: string): Promise<any[]> {
    return db
      .selectFrom('email_campaign_sends as s')
      .innerJoin('email_campaigns as c', 'c.id', 's.campaign_id')
      .where('s.contact_id', '=', contactId)
      .where('c.organization_id', '=', organizationId)
      .select([
        's.id',
        's.campaign_id',
        's.email',
        's.status',
        's.opened_at',
        's.clicked_at',
        's.bounced_at',
        's.created_at',
        'c.name as campaign_name',
        'c.subject as campaign_subject',
      ] as any)
      .orderBy('s.created_at', 'desc')
      .execute();
  }
}

export const campaignSendRepository = new CampaignSendRepository();
