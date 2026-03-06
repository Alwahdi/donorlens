export type ColumnCategory =
  | 'core'           // Maps directly to our schema (name, email, address)
  | 'aggregate'      // Computed totals (All Time Raised, Total Contributions)
  | 'yearly_rollup'  // Year-specific breakdowns (2022 Donations, 2023 Amount)
  | 'relationship'   // IDs linking to other entities (Associated Donation IDs)
  | 'platform_meta'  // CRM-internal (Enrichment Status, Validation Result)
  | 'social'         // Social media profiles
  | 'education'      // School/education data
  | 'employment'     // Employer info (may map to custom_fields)
  | 'custom';        // Org-specific (Restaurant Gift Cards, etc.)

export interface ClassifiedColumn {
  header: string;
  category: ColumnCategory;
  reason: string;
}

const YEARLY_PATTERN = /^(19|20)\d{2}\s/i;
const YEAR_SUFFIX_PATTERN = /\b(19|20)\d{2}$/;

const AGGREGATE_KEYWORDS = [
  'all time', 'lifetime', 'total', 'number of', 'count of',
  'years contributed', 'months since', 'active subscription',
  'largest contribution', 'first contribution', 'last contribution',
  'number of years', 'number of notes', 'number of documents',
  'number of peer', 'all time raised',
];

const RELATIONSHIP_KEYWORDS = [
  'associated', 'related', 'linked',
];

const RELATIONSHIP_SUFFIXES = [
  'ids', 'id',
];

const PLATFORM_META_KEYWORDS = [
  'enrichment', 'validation', 'ncoa', 'national change of address',
  'contact id', 'contact type', 'profile image url',
  'mailing list joined', 'joined mailing list',
  'annual summary pdf', 'seat number', 'table number',
  'for vip', 'campaign message',
];

const SOCIAL_KEYWORDS = [
  'facebook', 'linkedin', 'twitter', 'x profile', 'instagram',
  'google plus', 'social media', 'whatsapp',
];

const EDUCATION_KEYWORDS = [
  'high school', 'undergraduate', 'graduate', 'post-graduate',
  'school attended', 'completion date',
];

const EMPLOYMENT_KEYWORDS = [
  'employer', 'position/title', 'annual income',
  'length of time at current employer',
];

const CAMPAIGN_ACTIVITY_KEYWORDS = [
  'made a transaction in this campaign',
  'donated in this campaign',
  'registered in this campaign',
  'volunteered in this campaign',
  'made a sponsorship in this campaign',
  'made an item order in this campaign',
  'joined the mailing list in this campaign',
];

function matchesAny(normalized: string, keywords: string[]): boolean {
  return keywords.some((kw) => normalized.includes(kw));
}

export function classifyColumn(header: string): ClassifiedColumn {
  const norm = header.toLowerCase().trim();

  // Yearly rollups: "2022 Donations", "2023 Contribution Amount", "2024 Annual Summary PDF"
  if (YEARLY_PATTERN.test(header) || (YEAR_SUFFIX_PATTERN.test(header) && norm.length > 6)) {
    return { header, category: 'yearly_rollup', reason: 'Year-specific breakdown column' };
  }

  // Campaign activity flags
  if (matchesAny(norm, CAMPAIGN_ACTIVITY_KEYWORDS)) {
    return { header, category: 'aggregate', reason: 'Campaign activity flag' };
  }

  // Aggregate/computed columns
  if (matchesAny(norm, AGGREGATE_KEYWORDS)) {
    return { header, category: 'aggregate', reason: 'Computed aggregate value' };
  }

  // Platform metadata (check before social — "Social Media Enrichment" is metadata, not social)
  if (matchesAny(norm, PLATFORM_META_KEYWORDS)) {
    return { header, category: 'platform_meta', reason: 'Platform-specific metadata' };
  }

  // Social profiles (check before relationship — "LinkedIn" contains "linked")
  if (matchesAny(norm, SOCIAL_KEYWORDS)) {
    return { header, category: 'social', reason: 'Social media profile' };
  }

  // Education
  if (matchesAny(norm, EDUCATION_KEYWORDS)) {
    return { header, category: 'education', reason: 'Education data' };
  }

  // Relationship IDs: "Associated Donation IDs", "Associated Event IDs"
  if (matchesAny(norm, RELATIONSHIP_KEYWORDS) && RELATIONSHIP_SUFFIXES.some((s) => norm.endsWith(s))) {
    return { header, category: 'relationship', reason: 'Relationship ID reference' };
  }
  // Also catch "Associated Relationships", "Associated Group ID"
  if (matchesAny(norm, RELATIONSHIP_KEYWORDS)) {
    return { header, category: 'relationship', reason: 'Relationship reference' };
  }

  // Employment (but not basic employer/position which we might want)
  if (norm.startsWith('employer ') && (norm.includes('address') || norm.includes('city') || norm.includes('state') || norm.includes('postal') || norm.includes('country') || norm.includes('phone'))) {
    return { header, category: 'employment', reason: 'Employer detail' };
  }

  // Websites field is useful custom data
  if (norm === 'websites') {
    return { header, category: 'social', reason: 'Website URL' };
  }

  // Default: core (the mapper will decide if it actually maps)
  return { header, category: 'core', reason: 'Potential core data' };
}

export function classifyColumns(headers: string[]): ClassifiedColumn[] {
  return headers.map(classifyColumn);
}

export function filterCoreHeaders(headers: string[]): { coreHeaders: string[]; skippedColumns: ClassifiedColumn[] } {
  const classified = classifyColumns(headers);
  const coreHeaders: string[] = [];
  const skippedColumns: ClassifiedColumn[] = [];

  for (const col of classified) {
    if (col.category === 'core' || col.category === 'employment') {
      coreHeaders.push(col.header);
    } else {
      skippedColumns.push(col);
    }
  }

  return { coreHeaders, skippedColumns };
}

export interface ColumnClassificationSummary {
  total: number;
  core: number;
  skipped: number;
  breakdown: Partial<Record<ColumnCategory, number>>;
  skippedColumns: ClassifiedColumn[];
}

export function summarizeClassification(headers: string[]): ColumnClassificationSummary {
  const classified = classifyColumns(headers);
  const breakdown: Partial<Record<ColumnCategory, number>> = {};

  for (const col of classified) {
    breakdown[col.category] = (breakdown[col.category] || 0) + 1;
  }

  const skippedColumns = classified.filter((c) => c.category !== 'core' && c.category !== 'employment');

  return {
    total: headers.length,
    core: headers.length - skippedColumns.length,
    skipped: skippedColumns.length,
    breakdown,
    skippedColumns,
  };
}
