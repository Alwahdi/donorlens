import { matchingGiftRepository, MatchingGiftRepository } from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError, badRequest } from '../../infrastructure/errors/index.js';
import { db } from '../../infrastructure/database/kysely.js';
import type {
  CreateMatchRequestDto,
  UpdateMatchStatusDto,
  RecordMatchReceivedDto,
  MatchRequestFiltersDto,
  CreateCompanyDto,
  UpdateCompanyDto,
} from './validation.js';

export class MatchingGiftService {
  constructor(private readonly repo: MatchingGiftRepository = matchingGiftRepository) {}

  async searchCompanies(query: string, limit: number) {
    const cacheKey = `mgc:search:${query}:${limit}`;
    return cache.getOrSet(cacheKey, () => this.repo.searchCompanies(query, limit), 300);
  }

  async getCompany(id: string) {
    const company = await this.repo.getCompanyById(id);
    if (!company) throw new NotFoundError('Company not found');
    return company;
  }

  async listRequests(organizationId: string, filters: MatchRequestFiltersDto) {
    return this.repo.findRequests(organizationId, filters);
  }

  async getRequest(organizationId: string, id: string) {
    const request = await this.repo.getRequestById(organizationId, id);
    if (!request) throw new NotFoundError('Match request not found');
    return request;
  }

  async createMatchRequest(organizationId: string, data: CreateMatchRequestDto, userId: string) {
    // Validate donation exists
    const donation = await db
      .selectFrom('donations')
      .select(['id', 'amount', 'contact_id'])
      .where('id', '=', data.donationId)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    if (!donation) throw new NotFoundError('Donation not found');

    // Check no existing request
    const existing = await this.repo.getRequestByDonationId(organizationId, data.donationId);
    if (existing) throw badRequest('A match request already exists for this donation');

    // Get company
    const company = await this.repo.getCompanyById(data.companyId);
    if (!company) throw new NotFoundError('Company not found');
    const c = company as any;

    const donationAmount = Number((donation as any).amount);
    const maxMatch = c.maxAmount ?? c.max_amount;
    const matchRatio = Number(c.matchRatio ?? c.match_ratio ?? 1);
    const estimatedAmount = maxMatch
      ? Math.min(donationAmount * matchRatio, Number(maxMatch))
      : donationAmount * matchRatio;

    const request = await this.repo.createRequest({
      organization_id: organizationId,
      donation_id: data.donationId,
      contact_id: (donation as any).contactId ?? (donation as any).contact_id,
      company_id: data.companyId,
      company_name: c.name,
      donor_email: data.donorEmail || null,
      estimated_amount: Math.round(estimatedAmount * 100) / 100,
      created_by: userId,
    });

    await cache.delete(`mg:stats:${organizationId}`);
    return request;
  }

  async updateMatchRequestStatus(
    organizationId: string,
    requestId: string,
    data: UpdateMatchStatusDto,
    userId: string
  ) {
    const request = await this.repo.getRequestById(organizationId, requestId);
    if (!request) throw new NotFoundError('Match request not found');
    const r = request as any;

    if (r.status === 'received') throw badRequest('Cannot update a received match request');
    if (r.status === 'denied' && data.status !== 'submitted')
      throw badRequest('Denied requests can only be resubmitted');

    const update: Record<string, any> = { status: data.status, updated_by: userId };
    if (data.notes) update.notes = data.notes;

    if (data.status === 'submitted') update.submitted_at = new Date();
    else if (data.status === 'approved') update.approved_at = new Date();
    else if (data.status === 'denied') {
      update.denied_at = new Date();
      update.denied_reason = data.deniedReason || null;
    }

    const result = await this.repo.updateRequest(requestId, update);
    await cache.delete(`mg:stats:${organizationId}`);
    return result;
  }

  async recordMatchReceived(
    organizationId: string,
    requestId: string,
    data: RecordMatchReceivedDto,
    userId: string
  ) {
    const request = await this.repo.getRequestById(organizationId, requestId);
    if (!request) throw new NotFoundError('Match request not found');
    const r = request as any;
    if (r.status === 'received') throw badRequest('Match already recorded as received');

    // Create a linked donation for the matched amount
    const matchedDonation = await db
      .insertInto('donations')
      .values({
        organization_id: organizationId,
        contact_id: r.contactId ?? r.contact_id,
        amount: data.receivedAmount,
        date: data.date || new Date().toISOString().split('T')[0],
        status: 'completed',
        payment_method: 'check', // matching gifts typically arrive as checks
        donor_name: `Matching Gift - ${r.companyName ?? r.company_name}`,
        notes: `Matching gift from ${r.companyName ?? r.company_name} for donation ${r.donationId ?? r.donation_id}`,
        is_recurring: false,
      } as any)
      .returningAll()
      .executeTakeFirstOrThrow();

    await this.repo.updateRequest(requestId, {
      status: 'received',
      received_amount: data.receivedAmount,
      received_at: new Date(),
      matched_donation_id: (matchedDonation as any).id,
      updated_by: userId,
      notes: data.notes || r.notes,
    });

    await cache.delete(`mg:stats:${organizationId}`);
    return this.repo.getRequestById(organizationId, requestId);
  }

  async getStats(organizationId: string) {
    const cacheKey = `mg:stats:${organizationId}`;
    return cache.getOrSet(
      cacheKey,
      async () => {
        const raw = await this.repo.getStats(organizationId);
        if (!raw)
          return {
            totalPending: 0,
            totalPendingAmount: 0,
            totalReceived: 0,
            totalReceivedAmount: 0,
            totalEstimatedAmount: 0,
            conversionRate: 0,
            topCompanies: [],
          };
        const r = raw as any;
        const received = Number(r.totalReceived ?? r.total_received ?? 0);
        const totalProcessed = received + Number(r.totalPending ?? r.total_pending ?? 0);
        return {
          totalPending: r.totalPending ?? r.total_pending ?? 0,
          totalPendingAmount: Number(r.totalPendingAmount ?? r.total_pending_amount ?? 0),
          totalReceived: received,
          totalReceivedAmount: Number(r.totalReceivedAmount ?? r.total_received_amount ?? 0),
          totalEstimatedAmount: Number(r.totalEstimatedAmount ?? r.total_estimated_amount ?? 0),
          conversionRate:
            totalProcessed > 0 ? Math.round((received / totalProcessed) * 10000) / 100 : 0,
          topCompanies: (r.topCompanies ?? []).map((tc: any) => ({
            companyName: tc.companyName ?? tc.company_name,
            requestCount: tc.requestCount ?? tc.request_count,
            totalReceived: Number(tc.totalReceived ?? tc.total_received ?? 0),
          })),
        };
      },
      300
    );
  }

  // Admin company management
  async adminCreateCompany(data: CreateCompanyDto) {
    return this.repo.createCompany({
      name: data.name,
      domain: data.domain || null,
      match_ratio: data.matchRatio,
      min_amount: data.minAmount ?? 0,
      max_amount: data.maxAmount || null,
      annual_max: data.annualMax || null,
      eligibility_notes: data.eligibilityNotes || null,
      submission_url: data.submissionUrl || null,
      verification_required: data.verificationRequired,
    });
  }

  async adminUpdateCompany(id: string, data: UpdateCompanyDto) {
    const update: Record<string, any> = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.domain !== undefined) update.domain = data.domain;
    if (data.matchRatio !== undefined) update.match_ratio = data.matchRatio;
    if (data.minAmount !== undefined) update.min_amount = data.minAmount;
    if (data.maxAmount !== undefined) update.max_amount = data.maxAmount;
    if (data.annualMax !== undefined) update.annual_max = data.annualMax;
    if (data.eligibilityNotes !== undefined) update.eligibility_notes = data.eligibilityNotes;
    if (data.submissionUrl !== undefined) update.submission_url = data.submissionUrl;
    if (data.verificationRequired !== undefined)
      update.verification_required = data.verificationRequired;
    if (data.isActive !== undefined) update.is_active = data.isActive;
    return this.repo.updateCompany(id, update);
  }

  async adminListCompanies(page = 1, limit = 50) {
    return this.repo.listCompanies(page, limit);
  }
}

export const matchingGiftService = new MatchingGiftService();
