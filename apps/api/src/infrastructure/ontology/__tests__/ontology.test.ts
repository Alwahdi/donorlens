import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Hoisted mocks (available inside vi.mock factories) ─────────────
const { mockExecute, mockExecuteTakeFirstOrThrow, mockExecuteTakeFirst, chain, mockDb, mockCache } =
  vi.hoisted(() => {
    const mockExecute = vi.fn();
    const mockExecuteTakeFirstOrThrow = vi.fn();
    const mockExecuteTakeFirst = vi.fn();

    const chain: any = {};
    for (const method of [
      'insertInto', 'selectFrom', 'updateTable', 'deleteFrom',
      'values', 'onConflict', 'returningAll', 'where', 'select',
      'selectAll', 'orderBy', 'limit', 'offset', 'set', 'groupBy', '$if',
    ]) {
      chain[method] = vi.fn().mockReturnValue(chain);
    }
    chain.execute = mockExecute;
    chain.executeTakeFirstOrThrow = mockExecuteTakeFirstOrThrow;
    chain.executeTakeFirst = mockExecuteTakeFirst;

    const mockDb = {
      selectFrom: vi.fn().mockReturnValue(chain),
      insertInto: vi.fn().mockReturnValue(chain),
      updateTable: vi.fn().mockReturnValue(chain),
      deleteFrom: vi.fn().mockReturnValue(chain),
    };

    const mockCache = {
      getOrSet: vi.fn((_key: string, factory: () => Promise<any>) => factory()),
    };

    return { mockExecute, mockExecuteTakeFirstOrThrow, mockExecuteTakeFirst, chain, mockDb, mockCache };
  });

vi.mock('../../database/kysely.js', () => ({ db: mockDb }));

vi.mock('../../observability/logger.js', () => ({
  logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('../../cache/redis.js', () => ({ cache: mockCache }));

// ── Imports (after mocks) ──────────────────────────────────────────
import { RelationshipRepository } from '../repositories/relationship.repository.js';
import { SignalRepository } from '../repositories/signal.repository.js';
import { OntologyService } from '../ontology-service.js';
import {
  registerSignalComputer,
  getSignalComputer,
  getAllSignalComputers,
  computeAllSignalsForOrg,
} from '../signals/signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

// ────────────────────────────────────────────────────────────────────
// 1. RelationshipRepository
// ────────────────────────────────────────────────────────────────────
describe('RelationshipRepository', () => {
  const repo = new RelationshipRepository();
  const orgId = 'org-1';
  const dto = {
    organizationId: orgId,
    sourceType: 'person' as const,
    sourceId: 'p-1',
    targetType: 'campaign' as const,
    targetId: 'c-1',
    relationshipType: 'SUPPORTS' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue([{ numInsertedOrUpdatedRows: 1n }]);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ id: 'rel-1', ...dto });
    mockExecuteTakeFirst.mockResolvedValue({ id: 'rel-1' });
  });

  it('upsertRelationship calls insertInto on entity_relationships', async () => {
    await repo.upsertRelationship(dto);

    expect(mockDb.insertInto).toHaveBeenCalledWith('entity_relationships');
    expect(chain.values).toHaveBeenCalled();
    expect(chain.onConflict).toHaveBeenCalled();
    expect(chain.returningAll).toHaveBeenCalled();
    expect(mockExecuteTakeFirstOrThrow).toHaveBeenCalled();
  });

  it('endRelationship calls updateTable with ended_at', async () => {
    await repo.endRelationship(orgId, 'person', 'p-1', 'campaign', 'c-1', 'SUPPORTS');

    expect(mockDb.updateTable).toHaveBeenCalledWith('entity_relationships');
    expect(chain.set).toHaveBeenCalledWith(expect.objectContaining({ ended_at: expect.any(Date) }));
    expect(mockExecuteTakeFirst).toHaveBeenCalled();
  });

  it('findForEntity with defaults returns active relationships', async () => {
    mockExecute.mockResolvedValue([{ id: 'rel-1' }]);

    const result = await repo.findForEntity(orgId, 'person', 'p-1');

    expect(mockDb.selectFrom).toHaveBeenCalledWith('entity_relationships');
    expect(chain.where).toHaveBeenCalled();
    expect(chain.selectAll).toHaveBeenCalled();
    expect(chain.orderBy).toHaveBeenCalled();
    expect(chain.limit).toHaveBeenCalled();
    expect(chain.offset).toHaveBeenCalled();
    expect(result).toEqual([{ id: 'rel-1' }]);
  });

  it('bulkUpsert processes chunks correctly for >500 items', async () => {
    mockExecute.mockResolvedValue([{ numInsertedOrUpdatedRows: 1n }]);

    const dtos = Array.from({ length: 750 }, (_, i) => ({
      ...dto,
      sourceId: `p-${i}`,
    }));

    const count = await repo.bulkUpsert(dtos);

    // 2 chunks: 500 + 250
    expect(mockDb.insertInto).toHaveBeenCalledTimes(2);
    expect(count).toBe(2); // result.length for each chunk mock
  });

  it('bulkUpsert with empty array returns 0', async () => {
    const count = await repo.bulkUpsert([]);
    expect(count).toBe(0);
    expect(mockDb.insertInto).not.toHaveBeenCalled();
  });

  it('countForEntity returns numeric count', async () => {
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ count: 5 });

    const count = await repo.countForEntity(orgId, 'person', 'p-1');

    expect(mockDb.selectFrom).toHaveBeenCalledWith('entity_relationships');
    expect(count).toBe(5);
  });
});

// ────────────────────────────────────────────────────────────────────
// 2. SignalRepository
// ────────────────────────────────────────────────────────────────────
describe('SignalRepository', () => {
  const repo = new SignalRepository();
  const orgId = 'org-1';
  const signalDto: UpsertSignalDto = {
    organizationId: orgId,
    entityType: 'person',
    entityId: 'p-1',
    signalName: 'giving_score',
    signalValue: 7.5,
    signalMetadata: { recencyDays: 10 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue([{ numInsertedOrUpdatedRows: 1n }]);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ id: 'sig-1', ...signalDto });
    mockExecuteTakeFirst.mockResolvedValue({ id: 'sig-1' });
  });

  it('upsertSignal calls insertInto with correct values', async () => {
    await repo.upsertSignal(signalDto);

    expect(mockDb.insertInto).toHaveBeenCalledWith('entity_signals');
    expect(chain.values).toHaveBeenCalledWith(
      expect.objectContaining({
        organization_id: orgId,
        entity_type: 'person',
        entity_id: 'p-1',
        signal_name: 'giving_score',
        signal_value: 7.5,
      })
    );
    expect(chain.onConflict).toHaveBeenCalled();
    expect(mockExecuteTakeFirstOrThrow).toHaveBeenCalled();
  });

  it('getSignalsForEntity filters expired signals and orders by name', async () => {
    mockExecute.mockResolvedValue([{ signalName: 'giving_score', signalValue: 7.5 }]);

    const result = await repo.getSignalsForEntity(orgId, 'person', 'p-1');

    expect(mockDb.selectFrom).toHaveBeenCalledWith('entity_signals');
    expect(chain.where).toHaveBeenCalled();
    expect(chain.selectAll).toHaveBeenCalled();
    expect(chain.orderBy).toHaveBeenCalled();
    expect(result).toEqual([{ signalName: 'giving_score', signalValue: 7.5 }]);
  });

  it('getSignalAcrossEntities returns paginated data with meta', async () => {
    const signalRow = { entityId: 'p-1', signalValue: 9.0 };
    mockExecute.mockResolvedValue([signalRow]);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ total: 1 });

    const result = await repo.getSignalAcrossEntities(orgId, 'giving_score', { page: 1, limit: 10 });

    expect(result.data).toEqual([signalRow]);
    expect(result.meta).toEqual({ total: 1, page: 1, limit: 10, totalPages: 1 });
  });

  it('bulkUpsert chunks correctly for >500 signals', async () => {
    mockExecute.mockResolvedValue([{ numInsertedOrUpdatedRows: 1n }]);

    const dtos = Array.from({ length: 600 }, (_, i) => ({
      ...signalDto,
      entityId: `p-${i}`,
    }));

    const count = await repo.bulkUpsert(dtos);

    // 2 chunks: 500 + 100
    expect(mockDb.insertInto).toHaveBeenCalledTimes(2);
    expect(count).toBe(2);
  });

  it('bulkUpsert with empty array returns 0', async () => {
    const count = await repo.bulkUpsert([]);
    expect(count).toBe(0);
  });

  it('deleteExpired deletes expired records', async () => {
    mockExecute.mockResolvedValue([{ numDeletedRows: 3n }]);

    const count = await repo.deleteExpired();

    expect(mockDb.deleteFrom).toHaveBeenCalledWith('entity_signals');
    expect(chain.where).toHaveBeenCalled();
    expect(count).toBe(1); // result.length
  });
});

// ────────────────────────────────────────────────────────────────────
// 3. OntologyService
// ────────────────────────────────────────────────────────────────────
describe('OntologyService', () => {
  const service = new OntologyService();
  const orgId = 'org-1';

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue([]);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ count: 0, total: 0 });
  });

  it('getEntityRelationships delegates to repository via cache', async () => {
    mockExecute.mockResolvedValue([{ id: 'rel-1' }]);

    const result = await service.getEntityRelationships(orgId, 'person', 'p-1');

    expect(mockCache.getOrSet).toHaveBeenCalledWith(
      expect.stringContaining('ontology:rel:org-1:person:p-1'),
      expect.any(Function),
      120
    );
    expect(result).toEqual([{ id: 'rel-1' }]);
  });

  it('getEntitySignals delegates to repository via cache', async () => {
    mockExecute.mockResolvedValue([{ signalName: 'giving_score' }]);

    const result = await service.getEntitySignals(orgId, 'person', 'p-1');

    expect(mockCache.getOrSet).toHaveBeenCalledWith(
      'ontology:sig:org-1:person:p-1',
      expect.any(Function),
      120
    );
    expect(result).toEqual([{ signalName: 'giving_score' }]);
  });

  it('getEntityProfile returns combined relationships and signals', async () => {
    mockExecute.mockResolvedValue([]);

    const profile = await service.getEntityProfile(orgId, 'person', 'p-1');

    expect(profile).toEqual({
      entityType: 'person',
      entityId: 'p-1',
      relationships: [],
      signals: [],
    });
    expect(mockCache.getOrSet).toHaveBeenCalledTimes(2);
  });

  it('getSignalLeaderboard delegates to signalRepository', async () => {
    mockExecute.mockResolvedValue([{ entityId: 'p-1', signalValue: 9 }]);
    mockExecuteTakeFirstOrThrow.mockResolvedValue({ total: 1 });

    const result = await service.getSignalLeaderboard(orgId, 'giving_score');

    expect(result.data).toBeDefined();
    expect(result.meta).toBeDefined();
  });

  it('getEntityRelationships passes filter to cache key', async () => {
    mockExecute.mockResolvedValue([]);

    await service.getEntityRelationships(orgId, 'person', 'p-1', {
      relationshipType: 'SUPPORTS',
      activeOnly: true,
    });

    const cacheKey = (mockCache.getOrSet as any).mock.calls[0][0];
    expect(cacheKey).toContain('SUPPORTS');
  });
});

// ────────────────────────────────────────────────────────────────────
// 4. Signal Computer Framework
// ────────────────────────────────────────────────────────────────────
describe('Signal Computer Framework', () => {
  const mockComputer: SignalComputer = {
    name: 'churn_risk',
    entityType: 'person',
    compute: vi.fn().mockResolvedValue({
      organizationId: 'org-1',
      entityType: 'person',
      entityId: 'p-1',
      signalName: 'churn_risk',
      signalValue: 0.8,
    }),
    computeBatch: vi.fn().mockResolvedValue([
      {
        organizationId: 'org-1',
        entityType: 'person',
        entityId: 'p-1',
        signalName: 'churn_risk',
        signalValue: 0.8,
      },
    ]),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue([{ numInsertedOrUpdatedRows: 1n }]);
  });

  it('registerSignalComputer adds to registry', () => {
    registerSignalComputer(mockComputer);
    expect(getSignalComputer('churn_risk')).toBe(mockComputer);
  });

  it('getSignalComputer returns undefined for unknown signal', () => {
    expect(getSignalComputer('engagement_score')).toBeUndefined();
  });

  it('getAllSignalComputers returns all registered computers', () => {
    registerSignalComputer(mockComputer);
    const all = getAllSignalComputers();
    expect(all.length).toBeGreaterThanOrEqual(1);
    expect(all.some((c) => c.name === 'churn_risk')).toBe(true);
  });

  it('computeAllSignalsForOrg calls computeBatch and bulkUpserts', async () => {
    registerSignalComputer(mockComputer);

    const total = await computeAllSignalsForOrg('org-1');

    expect(mockComputer.computeBatch).toHaveBeenCalledWith('org-1');
    expect(total).toBeGreaterThanOrEqual(1);
  });

  it('computeAllSignalsForOrg handles computer errors gracefully', async () => {
    const failingComputer: SignalComputer = {
      name: 'upgrade_potential',
      entityType: 'person',
      compute: vi.fn(),
      computeBatch: vi.fn().mockRejectedValue(new Error('DB down')),
    };

    registerSignalComputer(failingComputer);

    // Should not throw
    const total = await computeAllSignalsForOrg('org-1');
    expect(typeof total).toBe('number');
  });
});

// ────────────────────────────────────────────────────────────────────
// 5. Giving Score Computer (RFM logic)
// ────────────────────────────────────────────────────────────────────
describe('GivingScore Computer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('compute returns correct RFM score for known values', async () => {
    const recentDate = new Date(Date.now() - 15 * 86400000); // 15 days ago
    mockExecuteTakeFirst.mockResolvedValue({
      id: 'p-1',
      totalGiven: 1000,
      totalGifts: 5,
      lastGiftDate: recentDate.toISOString(),
    });

    const computer = getSignalComputer('giving_score');
    // If not registered yet (isolated test), import triggers registration
    if (!computer) {
      await import('../signals/giving-score.js');
    }
    const comp = getSignalComputer('giving_score')!;
    expect(comp).toBeDefined();

    const result = await comp.compute('org-1', 'p-1');

    expect(result).not.toBeNull();
    expect(result!.signalName).toBe('giving_score');
    expect(result!.signalValue).toBeGreaterThan(0);
    expect(result!.signalMetadata).toHaveProperty('recencyDays');
    expect(result!.signalMetadata).toHaveProperty('frequency', 5);
    expect(result!.signalMetadata).toHaveProperty('monetary', 1000);
  });

  it('compute returns null for contact with zero gifts', async () => {
    mockExecuteTakeFirst.mockResolvedValue({
      id: 'p-2',
      totalGiven: 0,
      totalGifts: 0,
      lastGiftDate: null,
    });

    const comp = getSignalComputer('giving_score')!;
    const result = await comp.compute('org-1', 'p-2');

    expect(result).toBeNull();
  });

  it('compute returns null for non-existent contact', async () => {
    mockExecuteTakeFirst.mockResolvedValue(undefined);

    const comp = getSignalComputer('giving_score')!;
    const result = await comp.compute('org-1', 'p-99');

    expect(result).toBeNull();
  });

  it('computeBatch processes all contacts with gifts > 0', async () => {
    const recentDate = new Date(Date.now() - 30 * 86400000);
    mockExecute.mockResolvedValue([
      { id: 'p-1', totalGiven: 500, totalGifts: 3, lastGiftDate: recentDate.toISOString() },
      { id: 'p-2', totalGiven: 2000, totalGifts: 10, lastGiftDate: recentDate.toISOString() },
    ]);

    const comp = getSignalComputer('giving_score')!;
    const results = await comp.computeBatch('org-1');

    expect(results).toHaveLength(2);
    expect(results[0].entityId).toBe('p-1');
    expect(results[1].entityId).toBe('p-2');
    expect(results.every((r) => r.signalValue > 0)).toBe(true);
  });

  it('computeBatch returns empty array when no contacts have gifts', async () => {
    mockExecute.mockResolvedValue([]);

    const comp = getSignalComputer('giving_score')!;
    const results = await comp.computeBatch('org-1');

    expect(results).toEqual([]);
  });
});
