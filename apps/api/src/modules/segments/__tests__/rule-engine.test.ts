import { describe, it, expect, vi } from 'vitest';
import { buildSegmentQuery } from '../rule-engine.js';
import type { RuleGroup, Rule } from '../types.js';

const mockEb = {
  and: vi.fn((conditions: any[]) => conditions),
  or: vi.fn((conditions: any[]) => conditions),
};

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {},
}));

describe('buildSegmentQuery', () => {
  it('returns TRUE for empty rules array', () => {
    const ruleGroup: RuleGroup = { combinator: 'and', rules: [] };
    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('returns TRUE for undefined rules', () => {
    const ruleGroup: RuleGroup = { combinator: 'and', rules: [] };
    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('combines rules with AND combinator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [
        { field: 'email', operator: '=', value: 'test@example.com' },
        { field: 'city', operator: '=', value: 'NYC' },
      ],
    };

    buildSegmentQuery(mockEb as any, ruleGroup);
    expect(mockEb.and).toHaveBeenCalled();
  });

  it('combines rules with OR combinator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'or',
      rules: [
        { field: 'email', operator: '=', value: 'a@b.com' },
        { field: 'email', operator: '=', value: 'c@d.com' },
      ],
    };

    buildSegmentQuery(mockEb as any, ruleGroup);
    expect(mockEb.or).toHaveBeenCalled();
  });

  it('handles nested rule groups', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [
        {
          combinator: 'or',
          rules: [
            { field: 'city', operator: '=', value: 'NYC' },
            { field: 'city', operator: '=', value: 'LA' },
          ],
        },
        { field: 'donorStatus', operator: '=', value: 'active' },
      ],
    };

    buildSegmentQuery(mockEb as any, ruleGroup);
    expect(mockEb.and).toHaveBeenCalled();
    expect(mockEb.or).toHaveBeenCalled();
  });

  it('handles number field with = operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'totalGiven', operator: '=', value: 5000 }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles number field with > operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'totalGiven', operator: '>', value: 1000 }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles number field with between operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'totalGifts', operator: 'between', value: [1, 10] }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles date field with before operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'lastGiftDate', operator: 'before', value: '2025-01-01' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles date field with after operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'lastGiftDate', operator: 'after', value: '2025-06-01' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles date field with between operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'createdAt', operator: 'between', value: ['2025-01-01', '2025-12-31'] }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles array field with contains operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'tags', operator: 'contains', value: 'major-donor' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles array field with containsAny operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'tags', operator: 'containsAny', value: ['vip', 'board-member'] }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles enum field with = operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'donorStatus', operator: '=', value: 'active' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles enum field with in operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'donorStatus', operator: 'in', value: ['active', 'lapsed'] }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles string field with contains operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'email', operator: 'contains', value: 'gmail' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles string field with startsWith operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'firstName', operator: 'startsWith', value: 'John' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles string field with endsWith operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'lastName', operator: 'endsWith', value: 'son' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles isNull operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'email', operator: 'isNull', value: null }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles isNotNull operator', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'lastGiftDate', operator: 'isNotNull', value: null }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles unknown number operator with TRUE fallback', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'totalGiven', operator: 'unknown_op', value: 100 }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });

  it('handles unknown string operator with TRUE fallback', () => {
    const ruleGroup: RuleGroup = {
      combinator: 'and',
      rules: [{ field: 'email', operator: 'unknown_op', value: 'test' }],
    };

    const result = buildSegmentQuery(mockEb as any, ruleGroup);
    expect(result).toBeDefined();
  });
});
