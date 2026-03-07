import { recurringDonationRepository, RecurringDonationRepository } from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError, badRequest } from '../../infrastructure/errors/index.js';
import { randomBytes, createHash } from 'crypto';
import type { RecurringDonationFiltersDto } from './validation.js';

export class RecurringDonationService {
  constructor(private readonly repo: RecurringDonationRepository = recurringDonationRepository) {}

  async listSubscriptions(organizationId: string, filters: RecurringDonationFiltersDto) {
    return this.repo.findPaginated(organizationId, filters);
  }

  async getSubscription(organizationId: string, id: string) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Recurring subscription not found');
    const dunningEvents = await this.repo.getDunningEvents(id);
    return { ...sub, dunningEvents };
  }

  async getMetrics(organizationId: string) {
    const cacheKey = `recurring:metrics:${organizationId}`;
    return cache.getOrSet(cacheKey, async () => {
      const raw = await this.repo.getMetrics(organizationId);
      if (!raw) return { activeCount: 0, mrr: 0, pastDueCount: 0, pastDueAmount: 0, pausedCount: 0, canceledCount: 0, monthlyChurnRate: 0 };
      const r = raw as any;
      const churn = r.active30Ago > 0 ? (r.canceledLast30 / r.active30Ago) * 100 : 0;
      return {
        activeCount: r.activeCount ?? 0,
        mrr: r.activeMrr ?? 0,
        pastDueCount: r.pastDueCount ?? 0,
        pastDueAmount: r.pastDueAmount ?? 0,
        pausedCount: r.pausedCount ?? 0,
        canceledCount: r.canceledLast30 ?? 0,
        monthlyChurnRate: Math.round(churn * 100) / 100,
      };
    }, 300);
  }

  async retryPayment(organizationId: string, id: string) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Subscription not found');
    const s = sub as any;
    if (s.status !== 'past_due' && s.status !== 'unpaid') {
      throw badRequest('Can only retry failed subscriptions');
    }
    // In production, this would call Stripe:
    // const stripe = getStripeClient();
    // const invoices = await stripe.invoices.list({ subscription: s.stripeSubscriptionId, status: 'open', limit: 1 }, { stripeAccount: s.stripeAccountId });
    // if (invoices.data[0]) await stripe.invoices.pay(invoices.data[0].id, {}, { stripeAccount: s.stripeAccountId });
    await this.repo.createDunningEvent({
      recurring_subscription_id: id,
      organization_id: organizationId,
      event_type: 'manual_retry',
      metadata: { triggered_by: 'admin' },
    });
    return { success: true, message: 'Payment retry initiated' };
  }

  async pauseSubscription(organizationId: string, id: string, resumeAt?: string) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Subscription not found');
    const s = sub as any;
    if (s.status !== 'active') throw badRequest('Can only pause active subscriptions');

    await this.repo.update(id, {
      status: 'paused',
      paused_at: new Date(),
      resume_at: resumeAt ? new Date(resumeAt) : null,
    });
    this.invalidateCache(organizationId);
    return { success: true };
  }

  async resumeSubscription(organizationId: string, id: string) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Subscription not found');
    const s = sub as any;
    if (s.status !== 'paused') throw badRequest('Can only resume paused subscriptions');

    await this.repo.update(id, {
      status: 'active',
      paused_at: null,
      resume_at: null,
    });
    this.invalidateCache(organizationId);
    return { success: true };
  }

  async cancelSubscription(organizationId: string, id: string, reason?: string, immediate?: boolean) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Subscription not found');
    const s = sub as any;
    if (s.status === 'canceled') throw badRequest('Already canceled');

    const updateData: Record<string, any> = {
      cancellation_reason: reason || null,
    };

    if (immediate) {
      updateData.status = 'canceled';
      updateData.canceled_at = new Date();
    } else {
      updateData.cancel_at_period_end = true;
    }

    await this.repo.update(id, updateData);
    this.invalidateCache(organizationId);
    return { success: true };
  }

  async generatePortalLink(organizationId: string, id: string) {
    const sub = await this.repo.findById(organizationId, id);
    if (!sub) throw new NotFoundError('Subscription not found');

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

    await this.repo.update(id, {
      portal_token_hash: tokenHash,
      portal_token_expires_at: expiresAt,
    });

    return { token, expiresAt };
  }

  // Portal methods (public, token-based)
  async getByPortalToken(token: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const sub = await this.repo.findByPortalTokenHash(tokenHash);
    if (!sub) throw new NotFoundError('Invalid or expired portal link');
    return sub;
  }

  async updateAmountFromPortal(token: string, amountCents: number) {
    const sub = await this.getByPortalToken(token);
    const s = sub as any;
    if (s.status !== 'active') throw badRequest('Cannot update amount on non-active subscription');

    await this.repo.update(s.id, { amount_cents: amountCents });
    return { success: true, newAmountCents: amountCents };
  }

  async pauseFromPortal(token: string) {
    const sub = await this.getByPortalToken(token);
    const s = sub as any;
    if (s.status !== 'active') throw badRequest('Can only pause active subscriptions');
    await this.repo.update(s.id, { status: 'paused', paused_at: new Date() });
    return { success: true };
  }

  async resumeFromPortal(token: string) {
    const sub = await this.getByPortalToken(token);
    const s = sub as any;
    if (s.status !== 'paused') throw badRequest('Can only resume paused subscriptions');
    await this.repo.update(s.id, { status: 'active', paused_at: null });
    return { success: true };
  }

  async cancelFromPortal(token: string, reason?: string) {
    const sub = await this.getByPortalToken(token);
    const s = sub as any;
    if (s.status === 'canceled') throw badRequest('Already canceled');
    await this.repo.update(s.id, {
      status: 'canceled',
      canceled_at: new Date(),
      cancellation_reason: reason || 'Donor-initiated cancellation',
    });
    return { success: true };
  }

  private invalidateCache(organizationId: string) {
    cache.delete(`recurring:metrics:${organizationId}`);
  }
}

export const recurringDonationService = new RecurringDonationService();
