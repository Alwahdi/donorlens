import { pool } from '../../infrastructure/database/client.js';

export type SearchEntityType = 'contacts' | 'campaigns' | 'donations';

export interface SearchResultItem {
  id: string;
  type: SearchEntityType;
  title: string;
  subtitle: string;
  url: string;
  rank: number;
}

export interface FullTextSearchResult {
  contacts: SearchResultItem[];
  campaigns: SearchResultItem[];
  donations: SearchResultItem[];
}

const VALID_TYPES = new Set<SearchEntityType>(['contacts', 'campaigns', 'donations']);

export async function fullTextSearch(
  organizationId: string,
  query: string,
  types: SearchEntityType[],
  limitPerType: number
): Promise<FullTextSearchResult> {
  const result: FullTextSearchResult = { contacts: [], campaigns: [], donations: [] };
  const validTypes = types.filter((t) => VALID_TYPES.has(t));
  if (!validTypes.length || !query.trim()) return result;

  const promises: Promise<void>[] = [];

  if (validTypes.includes('contacts')) {
    promises.push(
      pool
        .query<{ id: string; first_name: string; last_name: string; email: string; rank: number }>(
          `SELECT id, first_name, last_name, email,
                  ts_rank(search_vector, plainto_tsquery('english', $1)) AS rank
           FROM contacts
           WHERE organization_id = $2
             AND deleted_at IS NULL
             AND search_vector @@ plainto_tsquery('english', $1)
           ORDER BY rank DESC
           LIMIT $3`,
          [query, organizationId, limitPerType]
        )
        .then(({ rows }) => {
          result.contacts = rows.map((r) => ({
            id: r.id,
            type: 'contacts' as const,
            title: [r.first_name, r.last_name].filter(Boolean).join(' ') || r.email || 'Unknown',
            subtitle: r.email || 'Contact',
            url: `/dashboard/donors/${r.id}`,
            rank: r.rank,
          }));
        })
    );
  }

  if (validTypes.includes('campaigns')) {
    promises.push(
      pool
        .query<{ id: string; name: string; status: string; rank: number }>(
          `SELECT id, name, status,
                  ts_rank(search_vector, plainto_tsquery('english', $1)) AS rank
           FROM campaigns
           WHERE organization_id = $2
             AND deleted_at IS NULL
             AND search_vector @@ plainto_tsquery('english', $1)
           ORDER BY rank DESC
           LIMIT $3`,
          [query, organizationId, limitPerType]
        )
        .then(({ rows }) => {
          result.campaigns = rows.map((r) => ({
            id: r.id,
            type: 'campaigns' as const,
            title: r.name,
            subtitle: r.status ? `${r.status} campaign` : 'Campaign',
            url: `/dashboard/campaigns/${r.id}`,
            rank: r.rank,
          }));
        })
    );
  }

  if (validTypes.includes('donations')) {
    promises.push(
      pool
        .query<{
          id: string;
          amount: string;
          currency: string;
          status: string;
          payment_method: string;
          first_name: string;
          last_name: string;
          rank: number;
        }>(
          `SELECT d.id, d.amount, d.currency, d.status, d.payment_method,
                  c.first_name, c.last_name,
                  ts_rank(d.search_vector, plainto_tsquery('english', $1)) AS rank
           FROM donations d
           LEFT JOIN contacts c ON c.id = d.contact_id
           WHERE d.organization_id = $2
             AND d.deleted_at IS NULL
             AND d.search_vector @@ plainto_tsquery('english', $1)
           ORDER BY rank DESC
           LIMIT $3`,
          [query, organizationId, limitPerType]
        )
        .then(({ rows }) => {
          result.donations = rows.map((r) => {
            const donor = [r.first_name, r.last_name].filter(Boolean).join(' ');
            return {
              id: r.id,
              type: 'donations' as const,
              title: `${r.currency} ${Number(r.amount).toFixed(2)} — ${donor || 'Anonymous'}`,
              subtitle: `${r.status} via ${r.payment_method}`,
              url: `/dashboard/donations/${r.id}`,
              rank: r.rank,
            };
          });
        })
    );
  }

  await Promise.all(promises);
  return result;
}
