/**
 * ProPublica Nonprofit Explorer API Client
 *
 * Provides search and EIN lookup for nonprofit organizations.
 * No API key required. Caches successful EIN lookups for 24h.
 */

import { cache } from '../cache/index.js';
import { logger } from '../observability/logger.js';

const BASE_URL = 'https://projects.propublica.org/nonprofits/api/v2';
const EIN_CACHE_TTL = 86400; // 24 hours
const REQUEST_TIMEOUT_MS = 10000;

// =============================================================================
// Types
// =============================================================================

export interface ProPublicaOrg {
  ein: string;
  name: string;
  city: string | null;
  state: string | null;
  nteeCode: string | null;
  rulingDate: string | null;
  revenue: number | null;
  assets: number | null;
  subsection: string | null;
  exemptOrgType: string | null;
  classification: string | null;
  deductibility: string | null;
  foundation: string | null;
  activity: string | null;
  organizationType: string | null;
  taxPeriod: string | null;
  assetcd: string | null;
  incomecd: string | null;
  filingRequirement: string | null;
  accountingPeriod: string | null;
  affiliation: string | null;
  groupExemptionNumber: string | null;
}

export interface ProPublicaSearchResult {
  ein: string;
  name: string;
  city: string | null;
  state: string | null;
  nteeCode: string | null;
  subsection: string | null;
}

// Raw ProPublica response shapes
interface RawOrg {
  ein: string | number;
  name: string;
  city?: string;
  state?: string;
  ntee_code?: string;
  ruling?: string;
  revenue_amount?: number;
  income_amount?: number;
  assets?: number;
  subsection_code?: string;
  exempt_org_type?: string;
  classification_codes?: string;
  deductibility_code?: string;
  foundation_code?: string;
  activity_codes?: string;
  organization_id?: string;
  tax_period?: string;
  asset_code?: string;
  income_code?: string;
  filing_requirement_code?: string;
  accounting_period?: string;
  affiliation_code?: string;
  group_exemption_number?: string;
}

interface RawSearchResponse {
  organizations: RawOrg[];
  total_results?: number;
  num_pages?: number;
}

interface RawOrgResponse {
  organization: RawOrg & {
    filings_with_data?: unknown[];
    filings_without_data?: unknown[];
  };
}

// =============================================================================
// Helpers
// =============================================================================

export function formatEIN(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 9) {
    throw new Error('EIN must be exactly 9 digits');
  }
  return digits;
}

export function isValidEIN(raw: string): boolean {
  try {
    formatEIN(raw);
    return true;
  } catch {
    return false;
  }
}

function mapOrg(raw: RawOrg): ProPublicaOrg {
  const ein = String(raw.ein).replace(/\D/g, '').padStart(9, '0');
  return {
    ein,
    name: raw.name,
    city: raw.city ?? null,
    state: raw.state ?? null,
    nteeCode: raw.ntee_code ?? null,
    rulingDate: raw.ruling ?? null,
    revenue: raw.revenue_amount ?? raw.income_amount ?? null,
    assets: raw.assets ?? null,
    subsection: raw.subsection_code ? `501(c)(${raw.subsection_code})` : null,
    exemptOrgType: raw.exempt_org_type ?? null,
    classification: raw.classification_codes ?? null,
    deductibility: raw.deductibility_code ?? null,
    foundation: raw.foundation_code ?? null,
    activity: raw.activity_codes ?? null,
    organizationType: raw.organization_id ?? null,
    taxPeriod: raw.tax_period ?? null,
    assetcd: raw.asset_code ?? null,
    incomecd: raw.income_code ?? null,
    filingRequirement: raw.filing_requirement_code ?? null,
    accountingPeriod: raw.accounting_period ?? null,
    affiliation: raw.affiliation_code ?? null,
    groupExemptionNumber: raw.group_exemption_number ?? null,
  };
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'DonorLens/2.0 (nonprofit-verify)' },
    });
  } finally {
    clearTimeout(timer);
  }
}

// =============================================================================
// Public API
// =============================================================================

/**
 * Search for nonprofits by name or keyword.
 */
export async function searchNonprofit(query: string): Promise<ProPublicaSearchResult[]> {
  const url = `${BASE_URL}/search.json?q=${encodeURIComponent(query)}`;

  try {
    const response = await fetchWithTimeout(url);

    if (response.status === 429) {
      logger.warn({ query }, 'ProPublica rate limit hit during search');
      return [];
    }

    if (!response.ok) {
      logger.warn({ query, status: response.status }, 'ProPublica search returned non-200');
      return [];
    }

    const body = (await response.json()) as RawSearchResponse;
    const orgs = body.organizations ?? [];

    return orgs.map((o) => ({
      ein: String(o.ein).replace(/\D/g, '').padStart(9, '0'),
      name: o.name,
      city: o.city ?? null,
      state: o.state ?? null,
      nteeCode: o.ntee_code ?? null,
      subsection: o.subsection_code ? `501(c)(${o.subsection_code})` : null,
    }));
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      logger.warn({ query }, 'ProPublica search timed out');
      return [];
    }
    logger.error({ err, query }, 'ProPublica search error');
    return [];
  }
}

/**
 * Look up a nonprofit by EIN. Returns null if not found.
 * Results are cached for 24h.
 */
export async function verifyEIN(ein: string): Promise<ProPublicaOrg | null> {
  let digits: string;
  try {
    digits = formatEIN(ein);
  } catch {
    return null;
  }

  const cacheKey = `propublica:ein:${digits}`;

  return cache.getOrSet<ProPublicaOrg | null>(
    cacheKey,
    async () => {
      const url = `${BASE_URL}/organizations/${digits}.json`;

      try {
        const response = await fetchWithTimeout(url);

        if (response.status === 404) {
          return null;
        }

        if (response.status === 429) {
          logger.warn({ ein: digits }, 'ProPublica rate limit hit during EIN lookup');
          // Don't cache rate-limit responses
          throw new Error('RATE_LIMITED');
        }

        if (!response.ok) {
          logger.warn({ ein: digits, status: response.status }, 'ProPublica EIN lookup failed');
          return null;
        }

        const body = (await response.json()) as RawOrgResponse;
        if (!body.organization) return null;

        return mapOrg(body.organization);
      } catch (err: unknown) {
        if (err instanceof Error) {
          if (err.message === 'RATE_LIMITED') throw err;
          if (err.name === 'AbortError') {
            logger.warn({ ein: digits }, 'ProPublica EIN lookup timed out');
            return null;
          }
        }
        logger.error({ err, ein: digits }, 'ProPublica EIN lookup error');
        return null;
      }
    },
    EIN_CACHE_TTL
  );
}
