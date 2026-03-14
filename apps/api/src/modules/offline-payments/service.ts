import { randomUUID } from 'crypto';
import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import { offlinePaymentRepository } from './repository.js';
import { campaignRepository } from '../campaigns/repositories/campaign.repository.js';
import { writeToOutbox } from '../../infrastructure/events/durable-bus.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { notFound, badRequest } from '../../infrastructure/errors/index.js';
import { cache } from '../../infrastructure/cache/redis.js';
import type {
  OrgPaymentMethodConfig,
  OfflinePaymentReport,
  PublicPaymentMethod,
  ManualDonationInput,
  ReviewReportInput,
} from './types.js';

export const offlinePaymentService = {
  // ── Payment Method Config ──────────────────────────────────────────────────

  async getOrgPaymentMethods(organizationId: string): Promise<OrgPaymentMethodConfig[]> {
    return offlinePaymentRepository.getPaymentMethods(organizationId);
  },

  async upsertPaymentMethodConfigs(
    organizationId: string,
    configs: Array<{
      method: string;
      enabled: boolean;
      displayName?: string;
      instructions?: string;
      accountIdentifier?: string;
      checkPayableTo?: string;
      checkMailAddress?: string;
      sortOrder?: number;
    }>
  ): Promise<OrgPaymentMethodConfig[]> {
    const results: OrgPaymentMethodConfig[] = [];
    for (const config of configs) {
      const result = await offlinePaymentRepository.upsertPaymentMethod(organizationId, config);
      results.push(result);
    }
    return results;
  },

  async getPublicPaymentMethods(orgSlug: string, slug: string): Promise<PublicPaymentMethod[]> {
    const campaign = await campaignRepository.findBySlugForPayment(orgSlug, slug);
    if (!campaign) throw notFound('Campaign not found');

    const methods = await offlinePaymentRepository.getEnabledPublicMethods(campaign.organizationId);
    return methods.map((m) => ({
      method: m.method,
      displayName: m.displayName,
      instructions: m.instructions,
      checkPayableTo: m.checkPayableTo,
      checkMailAddress: m.checkMailAddress,
    }));
  },

  // ── Manual Donation Recording ──────────────────────────────────────────────

  async recordManualDonation(
    organizationId: string,
    data: ManualDonationInput,
    userId: string
  ): Promise<any> {
    const nameParts = data.donorName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || '';

    const donation = await withTransaction(async (trx) => {
      let contactId: string | null = data.contactId ?? null;

      if (!contactId) {
        const existingContact = await trx
          .selectFrom('contacts')
          .where('organization_id', '=', organizationId)
          .where('first_name', 'ilike', firstName)
          .where('last_name', 'ilike', lastName)
          .select('id')
          .executeTakeFirst();

        if (existingContact) {
          contactId = existingContact.id;
        } else {
          const newContact = await trx
            .insertInto('contacts')
            .values({
              id: randomUUID(),
              organization_id: organizationId,
              first_name: firstName,
              last_name: lastName,
              email: data.donorEmail ?? null,
              donor_status: 'active',
              total_given: 0,
              total_gifts: 0,
              tags: [],
              custom_fields: {},
              created_at: new Date(),
              updated_at: new Date(),
              created_by: userId,
              updated_by: userId,
            })
            .returning('id')
            .executeTakeFirstOrThrow();
          contactId = newContact.id;
        }
      }

      const donationRow = await trx
        .insertInto('donations')
        .values({
          organization_id: organizationId,
          contact_id: contactId,
          campaign_id: data.campaignId ?? null,
          amount: data.amount,
          currency: 'USD',
          payment_method: data.paymentMethod,
          date: new Date(data.date),
          status: 'completed',
          notes: data.notes ?? null,
          receipt_number: `RCP-${new Date().getFullYear()}-${randomUUID().split('-')[0].toUpperCase()}`,
          is_recurring: false,
          created_by: userId,
          updated_by: userId,
        } as any)
        .returningAll()
        .executeTakeFirstOrThrow();

      // Create payment record for tracking
      await trx
        .insertInto('payment_records')
        .values({
          organization_id: organizationId,
          reference_type: 'donation',
          reference_id: donationRow.id,
          amount_cents: Math.round(data.amount * 100),
          currency: 'usd',
          status: 'succeeded',
          payment_method_type: data.paymentMethod,
          metadata: {
            source: 'manual',
            transactionRef: data.transactionRef,
            checkNumber: data.checkNumber,
          } as any,
        })
        .execute();

      // Update contact totals
      await trx
        .updateTable('contacts')
        .set((eb) => ({
          total_given: eb('total_given', '+', data.amount),
          total_gifts: eb('total_gifts', '+', 1),
          last_gift_date: new Date(data.date),
        }))
        .where('id', '=', contactId)
        .execute();

      await writeToOutbox(
        trx as never,
        DomainEvents.DONATION_CREATED,
        {
          donationId: donationRow.id,
          organizationId,
          userId,
          data: donationRow,
        },
        organizationId
      );

      return donationRow;
    });

    await eventBus.publish(DomainEvents.DONATION_CREATED, {
      donationId: donation.id,
      organizationId,
      userId,
      data: donation,
    });

    await cache.deletePattern(`donations:list:${organizationId}:*`);

    return donation;
  },

  // ── Self-Report Flow ──────────────────────────────────────────────────────

  async createPublicOfflineReport(
    orgSlug: string,
    slug: string,
    data: {
      donorName: string;
      donorEmail?: string;
      donorPhone?: string;
      paymentMethod: string;
      amountCents: number;
      transactionRef?: string;
      paidAt?: string;
      notes?: string;
    }
  ): Promise<OfflinePaymentReport> {
    const campaign = await campaignRepository.findBySlugForPayment(orgSlug, slug);
    if (!campaign) throw notFound('Campaign not found');

    const report = await offlinePaymentRepository.createReport({
      organizationId: campaign.organizationId,
      campaignId: campaign.id,
      donorName: data.donorName,
      donorEmail: data.donorEmail,
      donorPhone: data.donorPhone,
      paymentMethod: data.paymentMethod,
      amountCents: data.amountCents,
      transactionRef: data.transactionRef,
      paidAt: data.paidAt ? new Date(data.paidAt) : undefined,
      notes: data.notes,
    });

    await eventBus.publish(DomainEvents.OFFLINE_PAYMENT_REPORTED, {
      reportId: report.id,
      organizationId: campaign.organizationId,
      campaignId: campaign.id,
      data: report,
    });

    return report;
  },

  // ── Pending Review Queue ──────────────────────────────────────────────────

  async listPendingReports(organizationId: string, page: number, limit: number, status?: string) {
    return offlinePaymentRepository.listReports(organizationId, page, limit, status);
  },

  async getReport(organizationId: string, reportId: string): Promise<OfflinePaymentReport> {
    const report = await offlinePaymentRepository.getReportById(reportId, organizationId);
    if (!report) throw notFound('Report not found');
    return report;
  },

  async getPendingCount(organizationId: string): Promise<number> {
    return offlinePaymentRepository.getPendingCount(organizationId);
  },

  async reviewReport(
    organizationId: string,
    reportId: string,
    input: ReviewReportInput,
    userId: string
  ): Promise<OfflinePaymentReport> {
    const report = await offlinePaymentRepository.getReportById(reportId, organizationId);
    if (!report) throw notFound('Report not found');
    if (report.reviewStatus !== 'pending') {
      throw badRequest('Report has already been reviewed');
    }

    if (input.action === 'confirm') {
      return this.confirmReport(organizationId, report, input.notes, userId);
    } else {
      return this.rejectReport(organizationId, report, input.notes, userId);
    }
  },

  async confirmReport(
    organizationId: string,
    report: OfflinePaymentReport,
    notes: string | undefined,
    userId: string
  ): Promise<OfflinePaymentReport> {
    const amountDollars = report.amountCents / 100;
    const nameParts = report.donorName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || '';

    const donation = await withTransaction(async (trx) => {
      let contactId: string | null = null;
      const existingContact = await trx
        .selectFrom('contacts')
        .where('organization_id', '=', organizationId)
        .where('first_name', 'ilike', firstName)
        .where('last_name', 'ilike', lastName)
        .select('id')
        .executeTakeFirst();

      if (existingContact) {
        contactId = existingContact.id;
      } else {
        const newContact = await trx
          .insertInto('contacts')
          .values({
            id: randomUUID(),
            organization_id: organizationId,
            first_name: firstName,
            last_name: lastName,
            email: report.donorEmail ?? null,
            donor_status: 'active',
            total_given: 0,
            total_gifts: 0,
            tags: [],
            custom_fields: {},
            created_at: new Date(),
            updated_at: new Date(),
            created_by: userId,
            updated_by: userId,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        contactId = newContact.id;
      }

      const donationRow = await trx
        .insertInto('donations')
        .values({
          organization_id: organizationId,
          contact_id: contactId,
          campaign_id: report.campaignId ?? null,
          amount: amountDollars,
          currency: 'USD',
          payment_method: report.paymentMethod,
          date: report.paidAt,
          status: 'completed',
          notes: report.notes ?? null,
          receipt_number: `RCP-${new Date().getFullYear()}-${randomUUID().split('-')[0].toUpperCase()}`,
          is_recurring: false,
          created_by: userId,
          updated_by: userId,
        } as any)
        .returningAll()
        .executeTakeFirstOrThrow();

      await trx
        .insertInto('payment_records')
        .values({
          organization_id: organizationId,
          reference_type: 'donation',
          reference_id: donationRow.id,
          amount_cents: report.amountCents,
          currency: 'usd',
          status: 'succeeded',
          payment_method_type: report.paymentMethod,
          offline_report_id: report.id,
          metadata: {
            source: 'self_report',
            transactionRef: report.transactionRef,
          } as any,
        })
        .execute();

      await trx
        .updateTable('contacts')
        .set((eb) => ({
          total_given: eb('total_given', '+', amountDollars),
          total_gifts: eb('total_gifts', '+', 1),
          last_gift_date: report.paidAt,
        }))
        .where('id', '=', contactId)
        .execute();

      return donationRow;
    });

    const updated = await offlinePaymentRepository.updateReportReview(report.id, organizationId, {
      reviewStatus: 'confirmed',
      reviewedBy: userId,
      reviewNotes: notes,
      donationId: donation.id,
    });

    await eventBus.publish(DomainEvents.OFFLINE_PAYMENT_CONFIRMED, {
      reportId: report.id,
      donationId: donation.id,
      organizationId,
      userId,
    });

    await cache.deletePattern(`donations:list:${organizationId}:*`);

    return updated;
  },

  async rejectReport(
    organizationId: string,
    report: OfflinePaymentReport,
    notes: string | undefined,
    userId: string
  ): Promise<OfflinePaymentReport> {
    const updated = await offlinePaymentRepository.updateReportReview(report.id, organizationId, {
      reviewStatus: 'rejected',
      reviewedBy: userId,
      reviewNotes: notes,
    });

    await eventBus.publish(DomainEvents.OFFLINE_PAYMENT_REJECTED, {
      reportId: report.id,
      organizationId,
      userId,
    });

    return updated;
  },
};
