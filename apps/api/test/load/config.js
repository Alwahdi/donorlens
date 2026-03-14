/**
 * Shared configuration for k6 load tests.
 *
 * Environment variables:
 *   BASE_URL      — API base URL (default: http://localhost:3001)
 *   TEST_TOKEN    — Bearer token for authenticated endpoints
 *   ORG_ID        — Organization ID header value
 */

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
export const TOKEN = __ENV.TEST_TOKEN || '';
export const ORG_ID = __ENV.ORG_ID || '';

export function authHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (TOKEN) h['Authorization'] = `Bearer ${TOKEN}`;
  if (ORG_ID) h['X-Organization-Id'] = ORG_ID;
  return h;
}

/**
 * Weighted random endpoint selector.
 *
 * @param {Array<{weight: number, fn: Function}>} entries
 * @returns {Function} the selected endpoint function
 */
export function weightedRandom(entries) {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let r = Math.random() * total;
  for (const entry of entries) {
    r -= entry.weight;
    if (r <= 0) return entry.fn;
  }
  return entries[entries.length - 1].fn;
}
