import { ExpressionBuilder, Expression, SqlBool, sql } from 'kysely';
import type { Database } from '../../infrastructure/database/kysely.js';
import type { RuleGroup, Rule } from './types.js';

const FIELD_MAP: Record<string, string> = {
  totalGiven: 'total_given',
  totalGifts: 'total_gifts',
  donorStatus: 'donor_status',
  lastGiftDate: 'last_gift_date',
  firstName: 'first_name',
  lastName: 'last_name',
  createdAt: 'created_at',
  addressLine1: 'address_line1',
  postalCode: 'postal_code',
  city: 'city',
  state: 'state',
  country: 'country',
  email: 'email',
  tags: 'tags',
};

const NUMBER_FIELDS = new Set(['totalGiven', 'totalGifts']);
const DATE_FIELDS = new Set(['lastGiftDate', 'createdAt']);
const ARRAY_FIELDS = new Set(['tags']);
const ENUM_FIELDS = new Set(['donorStatus']);

function isRuleGroup(item: Rule | RuleGroup): item is RuleGroup {
  return 'combinator' in item && 'rules' in item;
}

function resolveColumn(field: string): string {
  const col = FIELD_MAP[field];
  if (!col) {
    throw new Error(`Unknown segment field: ${field}`);
  }
  return col;
}

function buildRuleExpression(
  eb: ExpressionBuilder<Database, 'contacts'>,
  rule: Rule
): Expression<SqlBool> {
  const col = resolveColumn(rule.field);
  const { operator, value } = rule;

  if (operator === 'isNull') {
    return sql<SqlBool>`${sql.ref(col)} IS NULL`;
  }
  if (operator === 'isNotNull') {
    return sql<SqlBool>`${sql.ref(col)} IS NOT NULL`;
  }

  if (NUMBER_FIELDS.has(rule.field)) {
    const num = Number(value);
    switch (operator) {
      case '=':
        return sql<SqlBool>`${sql.ref(col)} = ${num}`;
      case '!=':
        return sql<SqlBool>`${sql.ref(col)} != ${num}`;
      case '>':
        return sql<SqlBool>`${sql.ref(col)} > ${num}`;
      case '<':
        return sql<SqlBool>`${sql.ref(col)} < ${num}`;
      case '>=':
        return sql<SqlBool>`${sql.ref(col)} >= ${num}`;
      case '<=':
        return sql<SqlBool>`${sql.ref(col)} <= ${num}`;
      case 'between': {
        const [lo, hi] = Array.isArray(value) ? value : [0, 0];
        return sql<SqlBool>`${sql.ref(col)} BETWEEN ${Number(lo)} AND ${Number(hi)}`;
      }
      default:
        return sql<SqlBool>`TRUE`;
    }
  }

  if (DATE_FIELDS.has(rule.field)) {
    switch (operator) {
      case 'before':
        return sql<SqlBool>`${sql.ref(col)} < ${value}::timestamptz`;
      case 'after':
        return sql<SqlBool>`${sql.ref(col)} > ${value}::timestamptz`;
      case 'between': {
        const [lo, hi] = Array.isArray(value) ? value : [value, value];
        return sql<SqlBool>`${sql.ref(col)} BETWEEN ${lo}::timestamptz AND ${hi}::timestamptz`;
      }
      default:
        return sql<SqlBool>`TRUE`;
    }
  }

  if (ARRAY_FIELDS.has(rule.field)) {
    switch (operator) {
      case 'contains':
        return sql<SqlBool>`${value} = ANY(${sql.ref(col)})`;
      case 'containsAny': {
        const arr = Array.isArray(value) ? value : [value];
        return sql<SqlBool>`${sql.ref(col)} && ARRAY[${sql.join(
          arr.map((v: string) => sql`${v}`),
          sql`, `
        )}]::text[]`;
      }
      default:
        return sql<SqlBool>`TRUE`;
    }
  }

  if (ENUM_FIELDS.has(rule.field)) {
    switch (operator) {
      case '=':
        return sql<SqlBool>`${sql.ref(col)} = ${value}`;
      case '!=':
        return sql<SqlBool>`${sql.ref(col)} != ${value}`;
      case 'in': {
        const arr = Array.isArray(value) ? value : [value];
        return sql<SqlBool>`${sql.ref(col)} = ANY(ARRAY[${sql.join(
          arr.map((v: string) => sql`${v}`),
          sql`, `
        )}]::text[])`;
      }
      default:
        return sql<SqlBool>`TRUE`;
    }
  }

  // String fields (default)
  switch (operator) {
    case '=':
      return sql<SqlBool>`${sql.ref(col)} = ${value}`;
    case '!=':
      return sql<SqlBool>`${sql.ref(col)} != ${value}`;
    case 'contains':
      return sql<SqlBool>`${sql.ref(col)} ILIKE ${'%' + value + '%'}`;
    case 'startsWith':
      return sql<SqlBool>`${sql.ref(col)} ILIKE ${value + '%'}`;
    case 'endsWith':
      return sql<SqlBool>`${sql.ref(col)} ILIKE ${'%' + value}`;
    default:
      return sql<SqlBool>`TRUE`;
  }
}

export function buildSegmentQuery(
  eb: ExpressionBuilder<Database, 'contacts'>,
  ruleGroup: RuleGroup
): Expression<SqlBool> {
  if (!ruleGroup.rules || ruleGroup.rules.length === 0) {
    return sql<SqlBool>`TRUE`;
  }

  const conditions: Expression<SqlBool>[] = ruleGroup.rules.map((item) => {
    if (isRuleGroup(item)) {
      return buildSegmentQuery(eb, item);
    }
    return buildRuleExpression(eb, item);
  });

  if (ruleGroup.combinator === 'or') {
    return eb.or(conditions);
  }
  return eb.and(conditions);
}
