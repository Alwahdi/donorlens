import { db } from '../../infrastructure/database/index.js';

const DEFAULT_SLAS: Record<string, { firstResponse: number; resolution: number }> = {
  urgent: { firstResponse: 60, resolution: 240 },
  high: { firstResponse: 240, resolution: 1440 },
  medium: { firstResponse: 480, resolution: 2880 },
  low: { firstResponse: 1440, resolution: 4320 },
};

export type SlaStatus = 'on_track' | 'at_risk' | 'breached';

export interface SlaInfo {
  firstResponse: {
    target: number;
    elapsed: number;
    status: SlaStatus;
    respondedAt: string | null;
  };
  resolution: {
    target: number;
    elapsed: number;
    status: SlaStatus;
    resolvedAt: string | null;
  };
}

function computeStatus(elapsed: number, target: number): SlaStatus {
  if (elapsed >= target) return 'breached';
  if (elapsed >= target * 0.8) return 'at_risk';
  return 'on_track';
}

function minutesSince(from: Date, to?: Date | null): number {
  const end = to ? new Date(to) : new Date();
  return Math.max(0, Math.floor((end.getTime() - new Date(from).getTime()) / 60000));
}

async function getSlaPolicy(priority: string) {
  const policy = await db
    .selectFrom('supportSlaPolicies')
    .selectAll()
    .where('priority', '=', priority)
    .executeTakeFirst();

  if (policy) {
    return {
      firstResponse: (policy as any).firstResponseMinutes ?? (policy as any).first_response_minutes,
      resolution: (policy as any).resolutionMinutes ?? (policy as any).resolution_minutes,
    };
  }

  return DEFAULT_SLAS[priority] ?? DEFAULT_SLAS.medium;
}

async function calculateSlaStatus(ticket: {
  createdAt?: Date;
  created_at?: Date;
  firstResponseAt?: Date | null;
  first_response_at?: Date | null;
  resolvedAt?: Date | null;
  resolved_at?: Date | null;
  priority: string;
}): Promise<SlaInfo> {
  const createdAt = ticket.createdAt ?? ticket.created_at ?? new Date();
  const firstResponseAt = ticket.firstResponseAt ?? ticket.first_response_at ?? null;
  const resolvedAt = ticket.resolvedAt ?? ticket.resolved_at ?? null;
  const policy = await getSlaPolicy(ticket.priority);

  const frElapsed = minutesSince(createdAt, firstResponseAt);
  const resElapsed = minutesSince(createdAt, resolvedAt);

  return {
    firstResponse: {
      target: policy.firstResponse,
      elapsed: frElapsed,
      status: computeStatus(frElapsed, policy.firstResponse),
      respondedAt: firstResponseAt ? new Date(firstResponseAt).toISOString() : null,
    },
    resolution: {
      target: policy.resolution,
      elapsed: resElapsed,
      status: computeStatus(resElapsed, policy.resolution),
      resolvedAt: resolvedAt ? new Date(resolvedAt).toISOString() : null,
    },
  };
}

async function getSlaMetrics() {
  const tickets = await db
    .selectFrom('supportTickets')
    .select([
      'supportTickets.id',
      'supportTickets.priority',
      'supportTickets.status',
      'supportTickets.created_at',
      'supportTickets.first_response_at',
      'supportTickets.resolved_at',
    ])
    .execute();

  const byPriority: Record<
    string,
    {
      total: number;
      frCompliant: number;
      resCompliant: number;
      frTotalMinutes: number;
      frCount: number;
      resTotalMinutes: number;
      resCount: number;
      breached: number;
    }
  > = {};

  for (const priority of Object.keys(DEFAULT_SLAS)) {
    byPriority[priority] = {
      total: 0,
      frCompliant: 0,
      resCompliant: 0,
      frTotalMinutes: 0,
      frCount: 0,
      resTotalMinutes: 0,
      resCount: 0,
      breached: 0,
    };
  }

  let totalBreached = 0;
  let totalFrMinutes = 0;
  let totalFrCount = 0;
  let totalResMinutes = 0;
  let totalResCount = 0;

  for (const ticket of tickets) {
    const createdAt = (ticket as any).createdAt ?? (ticket as any).created_at;
    const firstResponseAt =
      (ticket as any).firstResponseAt ?? (ticket as any).first_response_at ?? null;
    const resolvedAt = (ticket as any).resolvedAt ?? (ticket as any).resolved_at ?? null;
    const priority = ticket.priority ?? 'medium';

    if (!byPriority[priority]) {
      byPriority[priority] = {
        total: 0,
        frCompliant: 0,
        resCompliant: 0,
        frTotalMinutes: 0,
        frCount: 0,
        resTotalMinutes: 0,
        resCount: 0,
        breached: 0,
      };
    }

    const bucket = byPriority[priority];
    const policy = await getSlaPolicy(priority);
    bucket.total++;

    const frElapsed = minutesSince(createdAt, firstResponseAt);
    const resElapsed = minutesSince(createdAt, resolvedAt);

    if (firstResponseAt) {
      bucket.frTotalMinutes += frElapsed;
      bucket.frCount++;
      totalFrMinutes += frElapsed;
      totalFrCount++;
      if (frElapsed <= policy.firstResponse) bucket.frCompliant++;
    }

    if (resolvedAt) {
      bucket.resTotalMinutes += resElapsed;
      bucket.resCount++;
      totalResMinutes += resElapsed;
      totalResCount++;
      if (resElapsed <= policy.resolution) bucket.resCompliant++;
    }

    const frBreached = frElapsed >= policy.firstResponse && !firstResponseAt;
    const resBreached = resElapsed >= policy.resolution && !resolvedAt;
    if (frBreached || resBreached) {
      bucket.breached++;
      totalBreached++;
    }
  }

  const complianceByPriority: Record<
    string,
    {
      total: number;
      firstResponseCompliance: number;
      resolutionCompliance: number;
      avgFirstResponseMinutes: number;
      avgResolutionMinutes: number;
      breached: number;
    }
  > = {};

  for (const [priority, b] of Object.entries(byPriority)) {
    if (b.total === 0) continue;
    complianceByPriority[priority] = {
      total: b.total,
      firstResponseCompliance: b.frCount > 0 ? Math.round((b.frCompliant / b.frCount) * 100) : 100,
      resolutionCompliance: b.resCount > 0 ? Math.round((b.resCompliant / b.resCount) * 100) : 100,
      avgFirstResponseMinutes: b.frCount > 0 ? Math.round(b.frTotalMinutes / b.frCount) : 0,
      avgResolutionMinutes: b.resCount > 0 ? Math.round(b.resTotalMinutes / b.resCount) : 0,
      breached: b.breached,
    };
  }

  return {
    avgFirstResponseMinutes: totalFrCount > 0 ? Math.round(totalFrMinutes / totalFrCount) : 0,
    avgResolutionMinutes: totalResCount > 0 ? Math.round(totalResMinutes / totalResCount) : 0,
    totalBreached,
    totalTickets: tickets.length,
    complianceByPriority,
  };
}

async function checkSlaBreach() {
  const openTickets = await db
    .selectFrom('supportTickets')
    .selectAll()
    .where('status', 'in', ['open', 'in_progress'])
    .execute();

  const breached: Array<{
    ticketId: string;
    priority: string;
    type: 'first_response' | 'resolution';
    elapsed: number;
    target: number;
  }> = [];

  for (const ticket of openTickets) {
    const createdAt = (ticket as any).createdAt ?? (ticket as any).created_at;
    const firstResponseAt =
      (ticket as any).firstResponseAt ?? (ticket as any).first_response_at ?? null;
    const priority = ticket.priority ?? 'medium';
    const policy = await getSlaPolicy(priority);

    if (!firstResponseAt) {
      const frElapsed = minutesSince(createdAt);
      if (frElapsed >= policy.firstResponse) {
        breached.push({
          ticketId: ticket.id,
          priority,
          type: 'first_response',
          elapsed: frElapsed,
          target: policy.firstResponse,
        });
      }
    }

    const resElapsed = minutesSince(createdAt);
    if (resElapsed >= policy.resolution) {
      breached.push({
        ticketId: ticket.id,
        priority,
        type: 'resolution',
        elapsed: resElapsed,
        target: policy.resolution,
      });
    }
  }

  return breached;
}

export const slaService = {
  getSlaPolicy,
  calculateSlaStatus,
  getSlaMetrics,
  checkSlaBreach,
};
