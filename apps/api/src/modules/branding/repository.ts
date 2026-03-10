import { db } from '../../infrastructure/database/kysely.js';
import type { OrgBranding, BrandingOverrides } from './types.js';

class BrandingRepository {
  async getBranding(orgId: string): Promise<OrgBranding> {
    const row = await db
      .selectFrom('organizations')
      .select('branding')
      .where('id', '=', orgId)
      .executeTakeFirst();

    return (row?.branding as OrgBranding) ?? {};
  }

  async updateBranding(orgId: string, branding: OrgBranding): Promise<OrgBranding> {
    await db
      .updateTable('organizations')
      .set({ branding: branding as any, updated_at: new Date() } as any)
      .where('id', '=', orgId)
      .execute();

    return branding;
  }

  async getCampaignBrandingOverrides(campaignId: string): Promise<BrandingOverrides | null> {
    const row = await db
      .selectFrom('campaigns')
      .select('branding_overrides')
      .where('id', '=', campaignId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    return (row?.branding_overrides as BrandingOverrides) ?? null;
  }

  async updateCampaignBrandingOverrides(
    campaignId: string,
    overrides: BrandingOverrides | null
  ): Promise<void> {
    await db
      .updateTable('campaigns')
      .set({ branding_overrides: overrides as any, updated_at: new Date() } as any)
      .where('id', '=', campaignId)
      .execute();
  }

  async getEventBrandingOverrides(eventId: string): Promise<BrandingOverrides | null> {
    const row = await db
      .selectFrom('events')
      .select('branding_overrides')
      .where('id', '=', eventId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    return (row?.branding_overrides as BrandingOverrides) ?? null;
  }

  async updateEventBrandingOverrides(
    eventId: string,
    overrides: BrandingOverrides | null
  ): Promise<void> {
    await db
      .updateTable('events')
      .set({ branding_overrides: overrides as any, updated_at: new Date() } as any)
      .where('id', '=', eventId)
      .execute();
  }
}

export const brandingRepository = new BrandingRepository();
