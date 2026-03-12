/**
 * EIN Verification Service
 *
 * Matches a provided org name against ProPublica data and returns
 * a structured verification result with confidence scoring.
 */

import { verifyEIN, type ProPublicaOrg } from './propublica.js';

// =============================================================================
// Types
// =============================================================================

export interface EINVerificationResult {
  verified: boolean;
  organization?: {
    name: string;
    ein: string;
    city: string | null;
    state: string | null;
    nteeCode: string | null;
    rulingDate: string | null;
    revenue: number | null;
    assets: number | null;
    subsection: string | null;
  };
  matchScore?: number; // 0–1
  reasons?: string[];
}

// =============================================================================
// Name matching helpers
// =============================================================================

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(
      /\b(the|a|an|of|for|and|inc|llc|corp|foundation|fund|association|society|org|organization)\b/g,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Simple character bigram similarity (Sørensen–Dice coefficient).
 * No external dependencies required.
 */
function diceCoefficient(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const getBigrams = (str: string): Map<string, number> => {
    const bigrams = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const bg = str.slice(i, i + 2);
      bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1);
    }
    return bigrams;
  };

  const aBigrams = getBigrams(a);
  const bBigrams = getBigrams(b);

  let intersection = 0;
  for (const [bg, count] of aBigrams) {
    const bCount = bBigrams.get(bg) ?? 0;
    intersection += Math.min(count, bCount);
  }

  return (2 * intersection) / (a.length - 1 + (b.length - 1));
}

function computeMatchScore(provided: string, propublica: string): number {
  const normProvided = normalize(provided);
  const normPropublica = normalize(propublica);

  // Exact normalized match
  if (normProvided === normPropublica) return 1.0;

  // Substring containment
  if (normPropublica.includes(normProvided) || normProvided.includes(normPropublica)) {
    return 0.85;
  }

  // Word overlap ratio
  const wordsProvided = new Set(normProvided.split(' ').filter(Boolean));
  const wordsPropublica = new Set(normPropublica.split(' ').filter(Boolean));
  const sharedWords = [...wordsProvided].filter((w) => wordsPropublica.has(w));
  const wordOverlap = sharedWords.length / Math.max(wordsProvided.size, wordsPropublica.size, 1);

  // Bigram similarity on normalized strings
  const dice = diceCoefficient(normProvided, normPropublica);

  // Weighted blend: word overlap carries more weight for org names
  return Math.min(1, wordOverlap * 0.6 + dice * 0.4);
}

// Threshold below which we consider names to NOT match
const MATCH_THRESHOLD = 0.5;

// =============================================================================
// Main export
// =============================================================================

export async function verifyOrganizationEIN(
  ein: string,
  orgName: string
): Promise<EINVerificationResult> {
  const propublicaOrg = await verifyEIN(ein);

  if (!propublicaOrg) {
    return {
      verified: false,
      reasons: ['EIN not found in IRS exempt organization database'],
    };
  }

  const matchScore = computeMatchScore(orgName, propublicaOrg.name);
  const reasons: string[] = [];

  if (matchScore < MATCH_THRESHOLD) {
    reasons.push(
      `Organization name does not match IRS records. Found: "${propublicaOrg.name}" (match score: ${Math.round(matchScore * 100)}%)`
    );
    return {
      verified: false,
      organization: mapResult(propublicaOrg),
      matchScore,
      reasons,
    };
  }

  if (matchScore < 0.8) {
    reasons.push(
      `Name partially matches IRS records (found: "${propublicaOrg.name}"). Please verify this is correct.`
    );
  }

  return {
    verified: true,
    organization: mapResult(propublicaOrg),
    matchScore,
    reasons: reasons.length > 0 ? reasons : undefined,
  };
}

function mapResult(org: ProPublicaOrg): EINVerificationResult['organization'] {
  return {
    name: org.name,
    ein: org.ein,
    city: org.city,
    state: org.state,
    nteeCode: org.nteeCode,
    rulingDate: org.rulingDate,
    revenue: org.revenue,
    assets: org.assets,
    subsection: org.subsection,
  };
}
