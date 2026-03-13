import { pledgeRepository, PledgeRepository } from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError, badRequest, forbidden } from '../../infrastructure/errors/index.js';
import { withTransaction } from '../../infrastructure/database/kysely.js';
import { addMonths } from 'date-fns';
import { randomBytes, createHash } from 'crypto';
import { stripe } from '../../infrastructure/stripe/client.js';
import { stripeAccountRepository, paymentRepository } from '../payments/repository.js';
import { PLATFORM_FEE_PERCENT } from '../payments/types.js';
import type {
  CreatePledgeDto,
  UpdatePledgeDto,
  RecordPledgePaymentDto,
  PledgeFiltersDto,
} from './validation.js';

export class PledgeService {
  constructor(private readonly repo: PledgeRepository = pledgeRepository) {}

  async listPledges(organizationId: string, filters: PledgeFiltersDto) {
    return this.repo.findPaginated(organizationId, filters);
  }

  async getPledge(organizationId: string, id: string) {
    const pledge = await this.repo.findWithInstallments(organizationId, id);
    if (!pledge) throw new NotFoundError('Pledge not found');
    return pledge;
  }

  async createPledge(organizationId: string, data: CreatePledgeDto, userId: string) {
    const pledge = await this.repo.create({
      organization_id: organizationId,
      contact_id: data.contactId,
      campaign_id: data.campaignId || null,
      total_amount: data.totalAmount,
      schedule: data.schedule,
      start_date: data.startDate,
      end_date: data.endDate || null,
      notes: data.notes || null,
      reminder_days_before: data.reminderDaysBefore ?? 7,
      created_by: userId,
      updated_by: userId,
    });

    const p = pledge as any;
    const installments = this.generateInstallments({
      id: p.id,
      organizationId,
      totalAmount: data.totalAmount,
      schedule: data.schedule,
      startDate: new Date(data.startDate),
      endDate: data.endDate ? new Date(data.endDate) : null,
    });

    if (installments.length) {
      await this.repo.createInstallments(installments);
    }

    await cache.delete(`pledges:stats:${organizationId}`);
    return this.repo.findWithInstallments(organizationId, p.id);
  }

  async updatePledge(organizationId: string, id: string, data: UpdatePledgeDto, userId: string) {
    const existing = await this.repo.findWithInstallments(organizationId, id);
    if (!existing) throw new NotFoundError('Pledge not found');

    const update: Record<string, any> = { updated_by: userId };
    if (data.totalAmount !== undefined) update.total_amount = data.totalAmount;
    if (data.endDate !== undefined) update.end_date = data.endDate;
    if (data.notes !== undefined) update.notes = data.notes;
    if (data.reminderDaysBefore !== undefined)
      update.reminder_days_before = data.reminderDaysBefore;
    if (data.status !== undefined) {
      update.status = data.status;
      if (data.status === 'cancelled' || data.status === 'written_off') {
        await this.repo.updatePendingInstallments(id, data.status);
      }
    }

    await this.repo.update(id, organizationId, update);
    await cache.delete(`pledges:stats:${organizationId}`);
    return this.repo.findWithInstallments(organizationId, id);
  }

  async deletePledge(organizationId: string, id: string, userId: string) {
    await this.repo.softDelete(id, organizationId, userId);
    await cache.delete(`pledges:stats:${organizationId}`);
  }

  async recordPayment(
    organizationId: string,
    pledgeId: string,
    data: RecordPledgePaymentDto,
    userId: string
  ) {
    const pledge = await this.repo.findWithInstallments(organizationId, pledgeId);
    if (!pledge) throw new NotFoundError('Pledge not found');

    const installment = await this.repo.getInstallment(data.installmentId, organizationId);
    if (!installment) throw new NotFoundError('Installment not found');
    const inst = installment as any;
    if ((inst.pledgeId ?? inst.pledge_id) !== pledgeId)
      throw badRequest('Installment does not belong to this pledge');

    const newPaidAmount = Number(inst.paidAmount ?? inst.paid_amount ?? 0) + data.amount;
    const instAmount = Number(inst.amount);
    const newStatus =
      newPaidAmount >= instAmount ? 'paid' : inst.status === 'overdue' ? 'overdue' : 'pending';

    await this.repo.updateInstallment(data.installmentId, {
      paid_amount: newPaidAmount,
      paid_date: data.date || new Date().toISOString().split('T')[0],
      status: newStatus,
      donation_id: data.donationId || null,
      notes: data.notes || inst.notes,
    });

    const totalPaid = await this.repo.recalcPaidAmount(pledgeId);
    const p = pledge as any;
    const totalAmount = Number(p.totalAmount ?? p.total_amount);
    if (totalPaid >= totalAmount) {
      await this.repo.update(pledgeId, organizationId, { status: 'fulfilled', updated_by: userId });
    }

    await cache.delete(`pledges:stats:${organizationId}`);
    return this.repo.findWithInstallments(organizationId, pledgeId);
  }

  async getStats(organizationId: string) {
    const cacheKey = `pledges:stats:${organizationId}`;
    return cache.getOrSet(
      cacheKey,
      async () => {
        const raw = await this.repo.getStats(organizationId);
        if (!raw)
          return {
            totalPledgedActive: 0,
            totalReceived: 0,
            fulfillmentRate: 0,
            overdueCount: 0,
            overdueAmount: 0,
            countByStatus: {},
          };
        const r = raw as any;
        const totalActive = Number(r.totalPledgedActive ?? r.total_pledged_active ?? 0);
        const totalReceived = Number(r.totalReceived ?? r.total_received ?? 0);
        return {
          totalPledgedActive: totalActive,
          totalReceived,
          fulfillmentRate:
            totalActive > 0 ? Math.round((totalReceived / totalActive) * 10000) / 100 : 0,
          overdueCount: r.overdueCount ?? r.overdue_count ?? 0,
          overdueAmount: Number(r.overdueAmount ?? r.overdue_amount ?? 0),
          countByStatus: {
            active: r.activeCount ?? r.active_count ?? 0,
            fulfilled: r.fulfilledCount ?? r.fulfilled_count ?? 0,
            overdue: r.overdueCount ?? r.overdue_count ?? 0,
            cancelled: r.cancelledCount ?? r.cancelled_count ?? 0,
            written_off: r.writtenOffCount ?? r.written_off_count ?? 0,
          },
        };
      },
      300
    );
  }

  async getReports(organizationId: string) {
    return this.repo.getReportByCampaign(organizationId);
  }

  async generatePortalLink(organizationId: string, id: string) {
    const pledge = await this.repo.findWithInstallments(organizationId, id);
    if (!pledge) throw new NotFoundError('Pledge not found');

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

    await this.repo.update(id, organizationId, {
      portal_token_hash: tokenHash,
      portal_token_expires_at: expiresAt,
    });

    return { token, expiresAt };
  }

  async getByPortalToken(token: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const pledge = await this.repo.findByPortalTokenHash(tokenHash);
    if (!pledge) throw new NotFoundError('Invalid or expired portal link');
    return pledge;
  }

  async recordPaymentFromPortal(token: string, installmentId: string, amount: number) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const pledge = await this.repo.findByPortalTokenHash(tokenHash);
    if (!pledge) throw new NotFoundError('Invalid or expired portal link');

    const p = pledge as any;
    const pledgeId = p.id;
    const organizationId = p.organizationId ?? p.organization_id;

    const installment = await this.repo.getInstallment(installmentId, organizationId);
    if (!installment) throw new NotFoundError('Installment not found');
    const inst = installment as any;
    if ((inst.pledgeId ?? inst.pledge_id) !== pledgeId)
      throw badRequest('Installment does not belong to this pledge');

    const newPaidAmount = Number(inst.paidAmount ?? inst.paid_amount ?? 0) + amount;
    const instAmount = Number(inst.amount);
    const newStatus =
      newPaidAmount >= instAmount ? 'paid' : inst.status === 'overdue' ? 'overdue' : 'pending';

    await this.repo.updateInstallment(installmentId, {
      paid_amount: newPaidAmount,
      paid_date: new Date().toISOString().split('T')[0],
      status: newStatus,
    });

    const totalPaid = await this.repo.recalcPaidAmount(pledgeId);
    const totalAmount = Number(p.totalAmount ?? p.total_amount);
    if (totalPaid >= totalAmount) {
      await this.repo.update(pledgeId, organizationId, { status: 'fulfilled' });
    }

    await cache.delete(`pledges:stats:${organizationId}`);
    return this.repo.findByPortalTokenHash(tokenHash);
  }

  async createPortalPaymentIntent(token: string, installmentId: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const pledge = await this.repo.findByPortalTokenHash(tokenHash);
    if (!pledge) throw new NotFoundError('Invalid or expired portal link');

    const p = pledge as any;
    const pledgeId = p.id;
    const organizationId = p.organizationId ?? p.organization_id;

    const installment = await this.repo.getInstallment(installmentId, organizationId);
    if (!installment) throw new NotFoundError('Installment not found');
    const inst = installment as any;
    if ((inst.pledgeId ?? inst.pledge_id) !== pledgeId)
      throw badRequest('Installment does not belong to this pledge');

    const status = inst.status;
    if (status !== 'pending' && status !== 'overdue')
      throw badRequest('This installment is not payable');

    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }

    const remainingAmount = Number(inst.amount) - Number(inst.paidAmount ?? inst.paid_amount ?? 0);
    const amountCents = Math.round(remainingAmount * 100);
    if (amountCents < 50) throw badRequest('Amount too small for card payment');

    const platformFeeCents = Math.round(amountCents * PLATFORM_FEE_PERCENT);
    const donorEmail = p.email ?? undefined;
    const donorName =
      [p.firstName ?? p.first_name, p.lastName ?? p.last_name].filter(Boolean).join(' ') ||
      undefined;

    const intent = await stripe.paymentIntents.create(
      {
        amount: amountCents,
        currency: 'usd',
        application_fee_amount: platformFeeCents,
        ...(donorEmail ? { receipt_email: donorEmail } : {}),
        description: `Pledge installment payment`,
        metadata: {
          organizationId,
          pledgeId,
          installmentId,
          referenceType: 'pledge_installment',
        },
      },
      { stripeAccount: connectedAccount.stripeAccountId }
    );

    await paymentRepository.create({
      organizationId,
      referenceType: 'donation',
      referenceId: pledgeId,
      stripePaymentIntentId: intent.id,
      stripeAccountId: connectedAccount.stripeAccountId,
      amountCents,
      currency: 'usd',
      platformFeeCents,
      status: 'pending',
      metadata: {
        pledgeId,
        installmentId,
        donorEmail,
        donorName,
        source: 'pledge_portal',
      },
    });

    return {
      clientSecret: intent.client_secret!,
      stripeAccountId: connectedAccount.stripeAccountId,
      amountCents,
    };
  }

  async confirmPortalPayment(token: string, installmentId: string, stripePaymentIntentId: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const pledge = await this.repo.findByPortalTokenHash(tokenHash);
    if (!pledge) throw new NotFoundError('Invalid or expired portal link');

    const p = pledge as any;
    const pledgeId = p.id;
    const organizationId = p.organizationId ?? p.organization_id;

    const installment = await this.repo.getInstallment(installmentId, organizationId);
    if (!installment) throw new NotFoundError('Installment not found');
    const inst = installment as any;
    if ((inst.pledgeId ?? inst.pledge_id) !== pledgeId)
      throw badRequest('Installment does not belong to this pledge');

    // Verify payment intent succeeded via Stripe
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    const pi = await stripe.paymentIntents.retrieve(
      stripePaymentIntentId,
      connectedAccount ? { stripeAccount: connectedAccount.stripeAccountId } : undefined
    );
    if (pi.status !== 'succeeded') throw badRequest('Payment has not been confirmed');

    const paidAmount = pi.amount / 100;
    const newPaidAmount = Number(inst.paidAmount ?? inst.paid_amount ?? 0) + paidAmount;
    const instAmount = Number(inst.amount);
    const newStatus =
      newPaidAmount >= instAmount ? 'paid' : inst.status === 'overdue' ? 'overdue' : 'pending';

    await this.repo.updateInstallment(installmentId, {
      paid_amount: newPaidAmount,
      paid_date: new Date().toISOString().split('T')[0],
      status: newStatus,
    });

    const totalPaid = await this.repo.recalcPaidAmount(pledgeId);
    const totalAmount = Number(p.totalAmount ?? p.total_amount);
    if (totalPaid >= totalAmount) {
      await this.repo.update(pledgeId, organizationId, { status: 'fulfilled' });
    }

    // Mark payment record as succeeded
    await paymentRepository.markSucceeded(stripePaymentIntentId);

    await cache.delete(`pledges:stats:${organizationId}`);
    return this.repo.findByPortalTokenHash(tokenHash);
  }

  private generateInstallments(pledge: {
    id: string;
    organizationId: string;
    totalAmount: number;
    schedule: string;
    startDate: Date;
    endDate: Date | null;
  }) {
    if (pledge.schedule === 'one_time') {
      return [
        {
          pledge_id: pledge.id,
          organization_id: pledge.organizationId,
          amount: pledge.totalAmount,
          due_date: pledge.startDate,
        },
      ];
    }

    const monthInterval = { monthly: 1, quarterly: 3, annual: 12 }[pledge.schedule] ?? 1;
    const end = pledge.endDate || addMonths(pledge.startDate, 12);
    const dates: Date[] = [];
    let current = new Date(pledge.startDate);
    while (current <= end) {
      dates.push(new Date(current));
      current = addMonths(current, monthInterval);
    }
    if (!dates.length) dates.push(new Date(pledge.startDate));

    const perInstallment = Math.round((pledge.totalAmount / dates.length) * 100) / 100;

    return dates.map((d, i) => ({
      pledge_id: pledge.id,
      organization_id: pledge.organizationId,
      amount:
        i === dates.length - 1
          ? Math.round((pledge.totalAmount - perInstallment * (dates.length - 1)) * 100) / 100
          : perInstallment,
      due_date: d,
    }));
  }
}

export const pledgeService = new PledgeService();
