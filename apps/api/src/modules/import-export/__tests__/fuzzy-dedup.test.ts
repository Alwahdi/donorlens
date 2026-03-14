import { describe, it, expect } from 'vitest';
import { detectFuzzyDuplicates, getDefaultDedupFields } from '../fuzzy-dedup.js';

describe('fuzzy-dedup', () => {
  describe('getDefaultDedupFields', () => {
    it('returns contact dedup fields', () => {
      expect(getDefaultDedupFields('contacts')).toEqual([
        'firstName',
        'lastName',
        'email',
        'phone',
      ]);
    });

    it('returns donation dedup fields', () => {
      expect(getDefaultDedupFields('donations')).toEqual([
        'contactEmail',
        'amount',
        'donationDate',
      ]);
    });
  });

  describe('detectFuzzyDuplicates', () => {
    it('returns empty when disabled', () => {
      const rows = [{ firstName: 'John', lastName: 'Doe' }];
      const result = detectFuzzyDuplicates(rows, {
        enabled: false,
        threshold: 0.3,
        fields: ['firstName', 'lastName'],
      });
      expect(result.totalDuplicates).toBe(0);
    });

    it('returns empty for empty rows', () => {
      const result = detectFuzzyDuplicates([], {
        enabled: true,
        threshold: 0.3,
        fields: ['firstName'],
      });
      expect(result.totalDuplicates).toBe(0);
    });

    it('detects exact duplicates', () => {
      const rows = [
        { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        { firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com' },
      ];
      const result = detectFuzzyDuplicates(rows, {
        enabled: true,
        threshold: 0.3,
        fields: ['firstName', 'lastName', 'email'],
      });
      expect(result.totalDuplicates).toBeGreaterThan(0);
      expect(result.duplicateGroups.length).toBeGreaterThan(0);
    });

    it('detects fuzzy name matches', () => {
      const rows = [
        { firstName: 'John', lastName: 'Doe' },
        { firstName: 'Jon', lastName: 'Doe' },
        { firstName: 'Alice', lastName: 'Wonderland' },
      ];
      const result = detectFuzzyDuplicates(rows, {
        enabled: true,
        threshold: 0.4,
        fields: ['firstName', 'lastName'],
      });
      expect(result.duplicateGroups.length).toBeGreaterThan(0);
      const match = result.duplicateGroups[0]![0]!;
      expect(match.matchedFields).toContain('lastName');
    });

    it('does not flag clearly different records', () => {
      const rows = [
        { firstName: 'John', lastName: 'Doe' },
        { firstName: 'Alice', lastName: 'Wonderland' },
        { firstName: 'Bob', lastName: 'Builder' },
      ];
      const result = detectFuzzyDuplicates(rows, {
        enabled: true,
        threshold: 0.2,
        fields: ['firstName', 'lastName'],
      });
      expect(result.totalDuplicates).toBe(0);
    });

    it('respects threshold setting', () => {
      const rows = [
        { firstName: 'John', lastName: 'Doe' },
        { firstName: 'Jonathan', lastName: 'Doe' },
      ];

      const strictResult = detectFuzzyDuplicates(rows, {
        enabled: true,
        threshold: 0.1,
        fields: ['firstName', 'lastName'],
      });

      const looseResult = detectFuzzyDuplicates(rows, {
        enabled: true,
        threshold: 0.6,
        fields: ['firstName', 'lastName'],
      });

      expect(looseResult.totalDuplicates).toBeGreaterThanOrEqual(strictResult.totalDuplicates);
    });
  });
});
