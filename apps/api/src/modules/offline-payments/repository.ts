import { db } from '../../infrastructure/database/kysely.js';
import type { OrgPaymentMethodConfig, OfflinePaymentReport } from './types.js';

export const offlinePaymentRepository = {
  // ── Payment Method Configs ──────────────────────────────────────────────────

  async getPaymentMethods(organizationId: string): Promise<OrgPaymentMethodConfig[]> {
    const rows = await db
      .selectFrom('organization_payment_methods')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .orderBy('sort_order', 'asc')
      .execute();
    return rows.map(mapPaymentMethodConfig);
  },

  async upsertPaymentMethod(
    organizationId: string,
    data: {
      method: string;
      enabled: boolean;
      displayName?: string;
      instructions?: string;
      accountIdentifier?: string;
      checkPayableTo?: string;
      checkMailAddress?: string;
      sortOrder?: number;
    }
  ): Promise<OrgPaymentMethodConfig> {
    const row = await db
      .insertInto('organization_payment_methods')
      .values({
        organization_id: organizationId,
        method: data.method,
        enabled: data.enabled,
        display_name: data.displayName ?? null,
        instructions: data.instructions ?? null,
        account_identifier: data.accountIdentifier ?? null,
        check_payable_to: data.checkPayableTo ?? null,
        check_mail_address: data.checkMailAddress ?? null,
        sort_order: data.sortOrder ?? 0,
      })
      .onConflict((oc) =>
        oc.columns(['organization_id', 'method']).doUpdateSet({
          enabled: data.enabled,
          display_name: data.displayName ?? null,
          instructions: data.instructions ?? null,
          account_identifier: data.accountIdentifier ?? null,
          check_payable_to: data.checkPayableTo ?? null,
          check_mail_address: data.checkMailAddress ?? null,
          sort_order: data.sortOrder ?? 0,
          updated_at: new Date(),
        })
      )
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapPaymentMethodConfig(row);
  },

  async getEnabledPublicMethods(organizationId: string): Promise<OrgPaymentMethodConfig[]> {
    const rows = await db
      .selectFrom('organization_payment_methods')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('enabled', '=', true)
      .orderBy('sort_order', 'asc')
      .execute();
    return rows.map(mapPaymentMethodConfig);
  },

  // ── Offline Payment Reports ─────────────────────────────────────────────────

  async createReport(data: {
    organizationId: string;
    campaignId?: string;
    donorName: string;
    donorEmail?: string;
    donorPhone?: string;
    paymentMethod: string;
    amountCents: number;
    transactionRef?: string;
    paidAt?: Date;
    notes?: string;
  }): Promise<OfflinePaymentReport> {
    const row = await db
      .insertInto('offline_payment_reports')
      .values({
        organization_id: data.organizationId,
        campaign_id: data.campaignId ?? null,
        donor_name: data.donorName,
        donor_email: data.donorEmail ?? null,
        donor_phone: data.donorPhone ?? null,
        payment_method: data.paymentMethod,
        amount_cents: data.amountCents,
        transaction_ref: data.transactionRef ?? null,
        paid_at: data.paidAt ?? new Date(),
        notes: data.notes ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapReport(row);
  },

  async listReports(
    organizationId: string,
    page: number,
    limit: number,
    status?: string
  ): Promise<{ data: OfflinePaymentReport[]; total: number }> {
    let query = db
      .selectFrom('offline_payment_reports')
      .where('organization_id', '=', organizationId);

    if (status) {
      query = query.where('review_status', '=', status);
    }

    const [rows, countRow] = await Promise.all([
      query
        .selectAll()
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset((page - 1) * limit)
        .execute(),
      query
        .select(db.fn.countAll<string>().as('total'))
        .executeTakeFirstOrThrow(),
    ]);

    return { data: rows.map(mapReport), total: Number((countRow as any).total) };
  },

  async getReportById(id: string, organizationId: string): Promise<OfflinePaymentReport | null> {
    const row = await db
      .selectFrom('offline_payment_reports')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    return row ? mapReport(row) : null;
  },

  async updateReportReview(
    id: string,
    organizationId: string,
    data: {
      reviewStatus: string;
      reviewedBy: string;
      reviewNotes?: string;
      donationId?: string;
    }
  ): Promise<OfflinePaymentReport> {
    const row = await db
      .updateTable('offline_payment_reports')
      .set({
        review_status: data.reviewStatus,
        reviewed_by: data.reviewedBy,
        reviewed_at: new Date(),
        review_notes: data.reviewNotes ?? null,
        donation_id: data.donationId ?? null,
        updated_at: new Date(),
      })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapReport(row);
  },

  async getPendingCount(organizationId: string): Promise<number> {
    const row = await db
      .selectFrom('offline_payment_reports')
      .select(db.fn.countAll<string>().as('total'))
      .where('organization_id', '=', organizationId)
      .where('review_status', '=', 'pending')
      .executeTakeFirstOrThrow();
    return Number((row as any).total);
  },
};

// ── Mappers ──────────────────────────────────────────────────────────────────

function mapPaymentMethodConfig(row: any): OrgPaymentMethodConfig {
  return {
    id: row.id,
    organizationId: row.organizationId,
    method: row.method,
    enabled: row.enabled,
    displayName: row.displayName,
    instructions: row.instructions,
    accountIdentifier: row.accountIdentifier,
    checkPayableTo: row.checkPayableTo,
    checkMailAddress: row.checkMailAddress,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapReport(row: any): OfflinePaymentReport {
  return {
    id: row.id,
    organizationId: row.organizationId,
    campaignId: row.campaignId,
    donorName: row.donorName,
    donorEmail: row.donorEmail,
    donorPhone: row.donorPhone,
    paymentMethod: row.paymentMethod,
    amountCents: row.amountCents,
    transactionRef: row.transactionRef,
    paidAt: row.paidAt,
    notes: row.notes,
    reviewStatus: row.reviewStatus,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt,
    reviewNotes: row.reviewNotes,
    donationId: row.donationId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
