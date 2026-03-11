import { BadRequestError } from '../../../infrastructure/errors/index.js';

const FORBIDDEN_KEYWORDS =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|COPY|EXECUTE)\b/i;
const SQL_COMMENTS = /(--|\/\*)/;
const LIMIT_PATTERN = /\bLIMIT\s+\d+/i;
const ORG_ID_PATTERN = /organization_id\s*=\s*\$1/i;

export function validateAndSanitize(sql: string, organizationId: string): string {
  let cleaned = sql.trim();

  while (cleaned.endsWith(';')) {
    cleaned = cleaned.slice(0, -1).trim();
  }

  if (SQL_COMMENTS.test(cleaned)) {
    throw new BadRequestError('SQL comments are not allowed', 'INVALID_QUERY');
  }

  if (FORBIDDEN_KEYWORDS.test(cleaned)) {
    const match = cleaned.match(FORBIDDEN_KEYWORDS);
    throw new BadRequestError(
      `Forbidden SQL operation: ${match?.[1]?.toUpperCase()}. Only SELECT queries are allowed.`,
      'FORBIDDEN_OPERATION'
    );
  }

  if (!/^\s*SELECT\b/i.test(cleaned)) {
    throw new BadRequestError('Only SELECT queries are allowed', 'INVALID_QUERY');
  }

  // Check for organization_id filter — inject if missing
  if (!ORG_ID_PATTERN.test(cleaned)) {
    const whereIndex = cleaned.search(/\bWHERE\b/i);
    if (whereIndex !== -1) {
      const insertPos = whereIndex + 5;
      cleaned =
        cleaned.slice(0, insertPos) + ' organization_id = $1 AND' + cleaned.slice(insertPos);
    } else {
      const fromMatch = cleaned.match(/\bFROM\s+\w+/i);
      if (fromMatch) {
        const afterFrom = (fromMatch.index ?? 0) + fromMatch[0].length;
        // Find the next clause boundary (JOIN, GROUP, ORDER, LIMIT, or end)
        const nextClause = cleaned
          .slice(afterFrom)
          .search(/\b(JOIN|LEFT|RIGHT|INNER|OUTER|CROSS|GROUP|ORDER|LIMIT|HAVING)\b/i);
        const insertPos = nextClause !== -1 ? afterFrom + nextClause : cleaned.length;
        cleaned =
          cleaned.slice(0, insertPos) + ' WHERE organization_id = $1 ' + cleaned.slice(insertPos);
      }
    }
  }

  // Append LIMIT if missing
  if (!LIMIT_PATTERN.test(cleaned)) {
    cleaned += ' LIMIT 1000';
  }

  return cleaned;
}
