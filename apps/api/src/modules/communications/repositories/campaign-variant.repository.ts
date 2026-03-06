import { db } from '../../../infrastructure/database/kysely.js';

export class CampaignVariantRepository {
  async create(data: {
    campaign_id: string;
    variant_label: string;
    subject: string;
    html_content: string;
    text_content?: string;
    preview_text?: string;
    split_percent: number;
  }): Promise<any> {
    return db
      .insertInto('email_campaign_variants' as any)
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findByCampaign(campaignId: string): Promise<any[]> {
    return db
      .selectFrom('email_campaign_variants' as any)
      .where('campaign_id', '=', campaignId)
      .selectAll()
      .orderBy('created_at', 'asc')
      .execute();
  }

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('email_campaign_variants' as any)
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async updateStats(
    id: string,
    stats: { sent_count?: number; open_count?: number; click_count?: number; bounce_count?: number }
  ): Promise<void> {
    await db
      .updateTable('email_campaign_variants' as any)
      .set(stats as any)
      .where('id', '=', id)
      .execute();
  }

  async selectWinner(id: string): Promise<any | null> {
    const result = await db
      .updateTable('email_campaign_variants' as any)
      .set({ is_winner: true } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .deleteFrom('email_campaign_variants' as any)
      .where('id', '=', id)
      .executeTakeFirst();
    return (result?.numDeletedRows ?? 0n) > 0n;
  }

  async getSplitPercentSum(campaignId: string, excludeVariantId?: string): Promise<number> {
    let query = db
      .selectFrom('email_campaign_variants' as any)
      .where('campaign_id', '=', campaignId) as any;

    if (excludeVariantId) {
      query = query.where('id', '!=', excludeVariantId);
    }

    const result = await query
      .select((eb: any) => eb.fn.sum('split_percent').as('total'))
      .executeTakeFirst();

    return Number(result?.total ?? 0);
  }
}

export const campaignVariantRepository = new CampaignVariantRepository();
