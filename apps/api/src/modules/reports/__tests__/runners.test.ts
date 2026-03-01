import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TopDonorsRunner } from '../runners/top-donors.runner.js';
import { LybuntRunner } from '../runners/lybunt.runner.js';
import { CampaignRoiRunner } from '../runners/campaign-roi.runner.js';
import { DonorRetentionRunner } from '../runners/donor-retention.runner.js';
import { YearOverYearRunner } from '../runners/year-over-year.runner.js';
import { RecurringDonorsRunner } from '../runners/recurring-donors.runner.js';
import type { Kysely } from 'kysely';
import type { Database } from '../../../infrastructure/database/kysely.js';

const ORG_ID = 'org-test-123';

function mockDb(rows: any[] = []) {
  const chain: Record<string, any> = {};
  const execute = vi.fn().mockResolvedValue(rows);
  const methods = [
    'selectFrom',
    'where',
    'select',
    'orderBy',
    'limit',
    'groupBy',
    'leftJoin',
    'innerJoin',
    'having',
  ];
  for (const m of methods) {
    chain[m] = vi.fn().mockReturnValue(chain);
  }
  chain.execute = execute;
  chain.executeTakeFirstOrThrow = vi.fn().mockResolvedValue(rows[0] ?? {});
  return chain as unknown as Kysely<Database>;
}

// ── TopDonorsRunner ──────────────────────────────────────────────────────────

describe('TopDonorsRunner', () => {
  it('returns rows with rank starting at 1', async () => {
    const dbRows = [
      { firstName: 'Alice', lastName: 'Smith', totalGiven: 5000 },
      { firstName: 'Bob', lastName: 'Jones', totalGiven: 3000 },
    ];
    const db = mockDb(dbRows);
    const runner = new TopDonorsRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].rank).toBe(1);
    expect(result.rows[1].rank).toBe(2);
  });

  it('computes summary with totalRevenue and avgGift', async () => {
    const dbRows = [{ totalGiven: 1000 }, { totalGiven: 3000 }];
    const db = mockDb(dbRows);
    const runner = new TopDonorsRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.summary.topDonorCount).toBe(2);
    expect(result.summary.totalRevenue).toBe(4000);
    expect(result.summary.avgGift).toBe(2000);
  });

  it('handles empty result set', async () => {
    const db = mockDb([]);
    const runner = new TopDonorsRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(0);
    expect(result.summary.topDonorCount).toBe(0);
    expect(result.summary.avgGift).toBe(0);
  });

  it('respects custom limit param', async () => {
    const db = mockDb([]);
    const runner = new TopDonorsRunner(db);
    await runner.run(ORG_ID, { limit: 50 });
    expect((db as any).limit).toHaveBeenCalledWith(50);
  });

  it('defines correct column definitions', async () => {
    const db = mockDb([]);
    const runner = new TopDonorsRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.columns.find((c) => c.key === 'rank')?.type).toBe('number');
    expect(result.columns.find((c) => c.key === 'totalGiven')?.type).toBe('currency');
    expect(result.columns.find((c) => c.key === 'lastGiftDate')?.type).toBe('date');
    expect(result.columns.find((c) => c.key === 'email')?.type).toBe('string');
  });
});

// ── LybuntRunner ─────────────────────────────────────────────────────────────

describe('LybuntRunner', () => {
  it('returns rows and LYBUNT-specific summary', async () => {
    const dbRows = [
      { firstName: 'Jane', lastYearTotal: 2500, lastYearGifts: 3 },
      { firstName: 'Tom', lastYearTotal: 500, lastYearGifts: 1 },
    ];
    const db = mockDb(dbRows);
    const runner = new LybuntRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(2);
    expect(result.summary).toHaveProperty('lybuntCount');
    expect(result.columns.find((c) => c.key === 'lastYearTotal')?.type).toBe('currency');
  });
});

// ── CampaignRoiRunner ────────────────────────────────────────────────────────

describe('CampaignRoiRunner', () => {
  it('computes netRaised for each campaign', async () => {
    const dbRows = [{ campaignName: 'Fall Gala', totalRaised: 10000, platformFeesUsd: 290 }];
    const db = mockDb(dbRows);
    const runner = new CampaignRoiRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows[0].netRaised).toBeCloseTo(9710, 0);
    expect(result.summary).toHaveProperty('totalCampaigns');
    expect(result.columns.find((c) => c.key === 'goalPct')?.type).toBe('percent');
  });
});

// ── DonorRetentionRunner ─────────────────────────────────────────────────────

describe('DonorRetentionRunner', () => {
  it('returns retention cohort data with summary', async () => {
    const dbRows = [
      {
        cohortYear: 2024,
        cohortSize: 100,
        retainedDonors: 75,
        lapsedDonors: 25,
        retentionRatePct: 75,
      },
      {
        cohortYear: 2023,
        cohortSize: 90,
        retainedDonors: 60,
        lapsedDonors: 30,
        retentionRatePct: 66.7,
      },
    ];
    const db = mockDb(dbRows);
    const runner = new DonorRetentionRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(2);
    expect(result.summary).toHaveProperty('avgRetentionRate');
    expect(result.columns.find((c) => c.key === 'retentionRatePct')?.type).toBe('percent');
  });
});

// ── YearOverYearRunner ───────────────────────────────────────────────────────

describe('YearOverYearRunner', () => {
  it('computes year-over-year change percentages', async () => {
    const dbRows = [
      { fiscalYear: 2024, totalRevenue: 80000, donorCount: 150, giftCount: 300, avgGift: 267 },
      { fiscalYear: 2025, totalRevenue: 100000, donorCount: 180, giftCount: 350, avgGift: 286 },
    ];
    const db = mockDb(dbRows);
    const runner = new YearOverYearRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(2);
    expect(result.summary).toHaveProperty('yearsAnalyzed');
    expect(result.summary).toHaveProperty('totalRevenue');
    expect(result.columns.find((c) => c.key === 'yoyRevenueChangePct')?.type).toBe('percent');
  });
});

// ── RecurringDonorsRunner ────────────────────────────────────────────────────

describe('RecurringDonorsRunner', () => {
  it('returns recurring donor data with MRR summary', async () => {
    const dbRows = [
      {
        firstName: 'Sarah',
        recurringFrequency: 'monthly',
        totalRecurringGiven: 1200,
        recurringGiftCount: 12,
        lastGiftAmount: 100,
      },
    ];
    const db = mockDb(dbRows);
    const runner = new RecurringDonorsRunner(db);
    const result = await runner.run(ORG_ID, {});

    expect(result.rows).toHaveLength(1);
    expect(result.summary).toHaveProperty('recurringDonors');
    expect(result.summary).toHaveProperty('mrr');
    expect(result.columns.find((c) => c.key === 'totalRecurringGiven')?.type).toBe('currency');
  });
});
