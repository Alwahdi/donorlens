import { describe, it, expect } from 'vitest';
import { applyTransformRules } from '../transformer.js';
import type { TransformRule } from '../types.js';

function makeRule(
  overrides: Partial<TransformRule> & { type: TransformRule['type'] }
): TransformRule {
  return {
    id: 'test-rule',
    sourceField: 'input',
    order: 0,
    config: {},
    ...overrides,
  };
}

describe('transformer', () => {
  describe('value_map', () => {
    it('maps values case-insensitively by default', () => {
      const rows = [{ status: 'Y' }, { status: 'n' }, { status: 'maybe' }];
      const rules = [
        makeRule({
          type: 'value_map',
          sourceField: 'status',
          config: { mapping: { Y: 'true', N: 'false' } },
        }),
      ];

      const { rows: result, transformLog } = applyTransformRules(rows, rules);
      expect(result[0]!.status).toBe('true');
      expect(result[1]!.status).toBe('false');
      expect(result[2]!.status).toBe('maybe');
      expect(transformLog[0]!.rowsAffected).toBe(2);
    });

    it('supports case-sensitive mapping', () => {
      const rows = [{ status: 'Y' }, { status: 'y' }];
      const rules = [
        makeRule({
          type: 'value_map',
          sourceField: 'status',
          config: { mapping: { Y: 'true' }, caseSensitive: true },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.status).toBe('true');
      expect(result[1]!.status).toBe('y');
    });
  });

  describe('concatenate', () => {
    it('joins fields with separator', () => {
      const rows = [{ firstName: 'John', lastName: 'Doe' }];
      const rules = [
        makeRule({
          type: 'concatenate',
          sourceField: 'firstName',
          targetField: 'fullName',
          config: { fields: ['firstName', 'lastName'], separator: ' ' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.fullName).toBe('John Doe');
    });

    it('skips empty fields', () => {
      const rows = [{ firstName: 'John', lastName: '' }];
      const rules = [
        makeRule({
          type: 'concatenate',
          sourceField: 'firstName',
          targetField: 'fullName',
          config: { fields: ['firstName', 'lastName'], separator: ' ' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.fullName).toBe('John');
    });
  });

  describe('split', () => {
    it('splits name using splitFullName for name fields', () => {
      const rows = [{ fullName: 'John Doe' }];
      const rules = [
        makeRule({
          type: 'split',
          sourceField: 'fullName',
          config: { targetFields: ['firstName', 'lastName'] },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.firstName).toBe('John');
      expect(result[0]!.lastName).toBe('Doe');
    });

    it('splits by custom delimiter', () => {
      const rows = [{ tag: 'a|b|c' }];
      const rules = [
        makeRule({
          type: 'split',
          sourceField: 'tag',
          config: { delimiter: '|', targetFields: ['t1', 't2', 't3'] },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.t1).toBe('a');
      expect(result[0]!.t2).toBe('b');
      expect(result[0]!.t3).toBe('c');
    });
  });

  describe('date_normalize', () => {
    it('normalizes various date formats to ISO', () => {
      const rows = [{ date: '03/14/2024' }, { date: 'March 14, 2024' }, { date: '2024-03-14' }];
      const rules = [makeRule({ type: 'date_normalize', sourceField: 'date' })];

      const { rows: result } = applyTransformRules(rows, rules);
      for (const row of result) {
        expect(row.date).toMatch(/^2024-03-14/);
      }
    });
  });

  describe('currency_clean', () => {
    it('strips currency symbols', () => {
      const rows = [{ amount: '$1,234.56' }];
      const rules = [makeRule({ type: 'currency_clean', sourceField: 'amount' })];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.amount).toBe('1234.56');
    });

    it('handles shorthand notation', () => {
      const rows = [{ amount: '1.5k' }];
      const rules = [makeRule({ type: 'currency_clean', sourceField: 'amount' })];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.amount).toBe('1500');
    });

    it('handles EU format', () => {
      const rows = [{ amount: '1.234,56' }];
      const rules = [makeRule({ type: 'currency_clean', sourceField: 'amount' })];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.amount).toBe('1234.56');
    });
  });

  describe('phone_normalize', () => {
    it('normalizes US phone to E.164', () => {
      const rows = [{ phone: '(212) 555-1234' }];
      const rules = [
        makeRule({
          type: 'phone_normalize',
          sourceField: 'phone',
          config: { defaultCountryCode: 'US' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.phone).toBe('+12125551234');
    });

    it('handles already-formatted E.164', () => {
      const rows = [{ phone: '+12125551234' }];
      const rules = [
        makeRule({
          type: 'phone_normalize',
          sourceField: 'phone',
          config: { defaultCountryCode: 'US' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.phone).toBe('+12125551234');
    });

    it('skips invalid phone numbers', () => {
      const rows = [{ phone: 'not a phone' }];
      const rules = [
        makeRule({
          type: 'phone_normalize',
          sourceField: 'phone',
          config: { defaultCountryCode: 'US' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.phone).toBe('not a phone');
    });
  });

  describe('case_transform', () => {
    it('transforms to uppercase', () => {
      const rows = [{ name: 'John Doe' }];
      const rules = [
        makeRule({
          type: 'case_transform',
          sourceField: 'name',
          config: { case: 'upper' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.name).toBe('JOHN DOE');
    });

    it('transforms to title case', () => {
      const rows = [{ name: 'john doe' }];
      const rules = [
        makeRule({
          type: 'case_transform',
          sourceField: 'name',
          config: { case: 'title' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.name).toBe('John Doe');
    });
  });

  describe('trim_whitespace', () => {
    it('trims and collapses whitespace', () => {
      const rows = [{ name: '  John   Doe  ' }];
      const rules = [makeRule({ type: 'trim_whitespace', sourceField: 'name' })];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.name).toBe('John Doe');
    });
  });

  describe('regex_replace', () => {
    it('replaces matching pattern', () => {
      const rows = [{ phone: '(555) 123-4567' }];
      const rules = [
        makeRule({
          type: 'regex_replace',
          sourceField: 'phone',
          config: { pattern: '[^0-9]', replacement: '', flags: 'g' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.phone).toBe('5551234567');
    });

    it('rejects overly long patterns', () => {
      const rows = [{ data: 'test' }];
      const rules = [
        makeRule({
          type: 'regex_replace',
          sourceField: 'data',
          config: { pattern: 'x'.repeat(201), replacement: '' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.data).toBe('test');
    });
  });

  describe('conditional_set', () => {
    it('sets field when condition matches (eq)', () => {
      const rows = [{ amount: '5000', level: '' }];
      const rules = [
        makeRule({
          type: 'conditional_set',
          sourceField: 'amount',
          config: {
            condition: { field: 'amount', operator: 'gt', value: '1000' },
            setField: 'level',
            setValue: 'major',
          },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.level).toBe('major');
    });

    it('does not set field when condition fails', () => {
      const rows = [{ amount: '50', level: '' }];
      const rules = [
        makeRule({
          type: 'conditional_set',
          sourceField: 'amount',
          config: {
            condition: { field: 'amount', operator: 'gt', value: '1000' },
            setField: 'level',
            setValue: 'major',
          },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.level).toBe('');
    });
  });

  describe('default_value', () => {
    it('fills empty fields with default', () => {
      const rows = [{ country: '' }, { country: 'Canada' }];
      const rules = [
        makeRule({
          type: 'default_value',
          sourceField: 'country',
          config: { value: 'US' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.country).toBe('US');
      expect(result[1]!.country).toBe('Canada');
    });
  });

  describe('address_parse', () => {
    it('parses freeform US address', () => {
      const rows = [{ address: '123 Main St, Springfield, IL 62701' }];
      const rules = [
        makeRule({
          type: 'address_parse',
          sourceField: 'address',
          config: {},
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.addressLine1).toBe('123 Main Street');
      expect(result[0]!.city).toBe('Springfield');
      expect(result[0]!.state).toBe('IL');
      expect(result[0]!.postalCode).toBe('62701');
    });

    it('handles simple street, city format', () => {
      const rows = [{ address: '456 Oak Ave, Portland' }];
      const rules = [
        makeRule({
          type: 'address_parse',
          sourceField: 'address',
          config: {},
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.addressLine1).toBe('456 Oak Avenue');
      expect(result[0]!.city).toBe('Portland');
    });
  });

  describe('rule ordering', () => {
    it('executes rules in order', () => {
      const rows = [{ amount: '$1,234.56', level: '' }];
      const rules = [
        makeRule({
          id: 'r2',
          type: 'conditional_set',
          sourceField: 'amount',
          order: 1,
          config: {
            condition: { field: 'amount', operator: 'gt', value: '1000' },
            setField: 'level',
            setValue: 'major',
          },
        }),
        makeRule({
          id: 'r1',
          type: 'currency_clean',
          sourceField: 'amount',
          order: 0,
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.amount).toBe('1234.56');
      expect(result[0]!.level).toBe('major');
    });
  });

  describe('does not mutate input', () => {
    it('returns new row objects', () => {
      const rows = [{ name: 'john' }];
      const rules = [
        makeRule({
          type: 'case_transform',
          sourceField: 'name',
          config: { case: 'upper' },
        }),
      ];

      const { rows: result } = applyTransformRules(rows, rules);
      expect(result[0]!.name).toBe('JOHN');
      expect(rows[0]!.name).toBe('john');
    });
  });
});
