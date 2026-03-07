import { taxReceiptRepository, TaxReceiptRepository } from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import { db } from '../../infrastructure/database/kysely.js';
import { randomUUID } from 'crypto';
import type { UpdateReceiptSettingsDto, ReceiptLogFiltersDto, BatchGenerateDto } from './validation.js';

export class TaxReceiptService {
  constructor(private readonly repo: TaxReceiptRepository = taxReceiptRepository) {}

  async getSettings(organizationId: string) {
    return this.repo.getSettings(organizationId);
  }

  async updateSettings(organizationId: string, data: UpdateReceiptSettingsDto) {
    const update: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        const snakeKey = key.replace(/[A-Z]/g, l => `_${l.toLowerCase()}`);
        update[snakeKey] = value;
      }
    }
    return this.repo.upsertSettings(organizationId, update);
  }

  async getYearEndPreview(organizationId: string, year: number, contactId: string) {
    const contact = await db.selectFrom('contacts')
      .select(['id', 'first_name', 'last_name', 'email'])
      .where('id', '=', contactId)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    if (!contact) throw new NotFoundError('Contact not found');

    const donations = await this.repo.getDonationsForDonorYear(organizationId, contactId, year);
    const totalGiven = donations.reduce((sum: number, d: any) => sum + Number(d.amount), 0);

    return {
      contact: contact as any,
      fiscalYear: year,
      totalGiven,
      giftCount: donations.length,
      donations: donations.map((d: any) => ({
        id: d.id,
        amount: Number(d.amount),
        date: d.date,
        receiptNumber: d.receiptNumber ?? d.receipt_number,
        campaignName: d.campaignName ?? d.campaign_name,
      })),
    };
  }

  async generateYearEndPdf(organizationId: string, year: number, contactId: string, userId: string) {
    const preview = await this.getYearEndPreview(organizationId, year, contactId);
    const settings = await this.getSettings(organizationId);
    const org = await db.selectFrom('organizations')
      .select(['name', 'ein_number', 'address_line1', 'city', 'state', 'zip_code'] as any)
      .where('id', '=', organizationId)
      .executeTakeFirst();

    const receiptNumber = await this.repo.getNextReceiptNumber(organizationId, year);

    // Log the generation
    await this.repo.createLogEntry({
      organization_id: organizationId,
      contact_id: contactId,
      receipt_type: 'year_end',
      fiscal_year: year,
      receipt_number: receiptNumber,
      total_amount: preview.totalGiven,
      donation_count: preview.giftCount,
      status: 'generated',
      generated_by: userId,
    });

    // Return data for PDF generation (actual PDF rendering would use @react-pdf/renderer)
    return {
      receiptNumber,
      organization: org,
      settings,
      preview,
    };
  }

  async sendYearEndReceipt(organizationId: string, year: number, contactId: string, userId: string) {
    const preview = await this.getYearEndPreview(organizationId, year, contactId);
    const c = preview.contact;
    if (!c.email) throw new NotFoundError('Contact has no email address');

    const receiptNumber = await this.repo.getNextReceiptNumber(organizationId, year);
    await this.repo.createLogEntry({
      organization_id: organizationId,
      contact_id: contactId,
      receipt_type: 'year_end',
      fiscal_year: year,
      receipt_number: receiptNumber,
      total_amount: preview.totalGiven,
      donation_count: preview.giftCount,
      status: 'sent',
      sent_to_email: c.email,
      sent_at: new Date(),
      generated_by: userId,
    });

    return { sentTo: c.email, receiptNumber };
  }

  async batchGenerate(organizationId: string, year: number, opts: BatchGenerateDto, userId: string) {
    const batchId = randomUUID();
    let donors = await this.repo.getDonorsForYear(organizationId, year);

    if (opts.contactIds?.length) {
      const ids = new Set(opts.contactIds);
      donors = donors.filter((d: any) => ids.has(d.contactId ?? d.contact_id));
    }

    for (const donor of donors) {
      const d = donor as any;
      const contactId = d.contactId ?? d.contact_id;
      try {
        const receiptNumber = await this.repo.getNextReceiptNumber(organizationId, year);
        await this.repo.createLogEntry({
          organization_id: organizationId,
          contact_id: contactId,
          receipt_type: 'year_end',
          fiscal_year: year,
          receipt_number: receiptNumber,
          total_amount: Number(d.totalGiven ?? d.total_given),
          donation_count: Number(d.giftCount ?? d.gift_count),
          status: opts.sendEmail ? 'sent' : 'generated',
          sent_to_email: opts.sendEmail ? d.email : null,
          sent_at: opts.sendEmail ? new Date() : null,
          batch_id: batchId,
          generated_by: userId,
        });
      } catch (err) {
        await this.repo.createLogEntry({
          organization_id: organizationId,
          contact_id: contactId,
          receipt_type: 'year_end',
          fiscal_year: year,
          receipt_number: `ERROR-${batchId.slice(0, 8)}`,
          total_amount: 0,
          status: 'failed',
          error_message: (err as Error).message,
          batch_id: batchId,
          generated_by: userId,
        });
      }
    }

    return { batchId, totalDonors: donors.length };
  }

  async getBatchStatus(organizationId: string, batchId: string) {
    return this.repo.getBatchStatus(organizationId, batchId);
  }

  async getReceiptLog(organizationId: string, filters: ReceiptLogFiltersDto) {
    return this.repo.findLogEntries(organizationId, filters);
  }

  async generateIndividualPdf(organizationId: string, donationId: string, userId: string) {
    const donation = await db.selectFrom('donations as d')
      .leftJoin('contacts as c', 'c.id', 'd.contact_id')
      .select(['d.id', 'd.amount', 'd.date', 'd.receipt_number', 'd.contact_id',
        'c.first_name', 'c.last_name', 'c.email'] as any)
      .where('d.id', '=', donationId)
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .executeTakeFirst();

    if (!donation) throw new NotFoundError('Donation not found');
    const d = donation as any;

    const year = new Date(d.date).getFullYear();
    const receiptNumber = d.receiptNumber ?? d.receipt_number ?? await this.repo.getNextReceiptNumber(organizationId, year);

    await this.repo.createLogEntry({
      organization_id: organizationId,
      contact_id: d.contactId ?? d.contact_id,
      receipt_type: 'individual',
      donation_id: donationId,
      receipt_number: receiptNumber,
      total_amount: Number(d.amount),
      status: 'generated',
      generated_by: userId,
    });

    return { receiptNumber, donation: d };
  }

  async sendIndividualReceipt(organizationId: string, donationId: string, userId: string) {
    const result = await this.generateIndividualPdf(organizationId, donationId, userId);
    const email = result.donation.email;
    if (!email) throw new NotFoundError('Donor has no email');
    return { sentTo: email, receiptNumber: result.receiptNumber };
  }
}

export const taxReceiptService = new TaxReceiptService();
