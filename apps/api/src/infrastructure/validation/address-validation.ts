import { z } from 'zod';
import { cache } from '../cache/redis.js';
import { logger as rootLogger } from '../observability/logger.js';

const logger = rootLogger.child({ module: 'address-validation' });

const ZIP_CACHE_TTL = 7 * 24 * 60 * 60; // 7 days

const US_STATES = new Set([
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
  'DC',
]);

export interface AddressInput {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
}

export interface AddressValidationResult {
  valid: boolean;
  normalized?: AddressInput;
  suggestions?: { city: string; state: string; stateAbbr: string }[];
  errors: string[];
  warnings: string[];
}

interface ZippopotamusPlace {
  'place name': string;
  state: string;
  'state abbreviation': string;
}

interface ZippopotamusResponse {
  places: ZippopotamusPlace[];
}

export const addressSchema = z.object({
  street1: z.string().min(3).max(200),
  street2: z.string().max(200).optional(),
  city: z.string().min(2).max(100),
  state: z.string().length(2).toUpperCase(),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  country: z.string().default('US'),
});

function toProperCase(str: string): string {
  return str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeAddress(address: AddressInput): AddressInput {
  return {
    street1: address.street1.trim(),
    street2: address.street2?.trim() || undefined,
    city: toProperCase(address.city.trim()),
    state: address.state.trim().toUpperCase(),
    zip: address.zip.trim(),
    country: (address.country ?? 'US').trim().toUpperCase(),
  };
}

async function lookupZip(zip: string): Promise<ZippopotamusPlace[] | null> {
  const cacheKey = `zip:${zip}`;

  const cached = await cache.get<ZippopotamusPlace[] | 'NOT_FOUND'>(cacheKey);
  if (cached !== null) {
    return cached === 'NOT_FOUND' ? null : cached;
  }

  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip}`, {
      signal: AbortSignal.timeout(3000),
    });

    if (res.status === 404) {
      await cache.set(cacheKey, 'NOT_FOUND', ZIP_CACHE_TTL);
      return null;
    }

    if (!res.ok) {
      logger.warn({ zip, status: res.status }, 'Zippopotam.us returned non-ok status');
      return undefined as any; // signal API error (fall back gracefully)
    }

    const data = (await res.json()) as ZippopotamusResponse;
    const places = data.places ?? [];
    await cache.set(cacheKey, places, ZIP_CACHE_TTL);
    return places;
  } catch (err: any) {
    logger.warn({ zip, err: err.message }, 'Zippopotam.us lookup failed, falling back');
    return undefined as any; // undefined = API down, skip cross-reference
  }
}

export async function validateAddress(address: AddressInput): Promise<AddressValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Structural validation
  if (!address.street1 || address.street1.trim().length < 3) {
    errors.push('Street address must be at least 3 characters');
  }
  if (!address.city || address.city.trim().length < 2) {
    errors.push('City is required');
  }

  const stateUpper = address.state?.trim().toUpperCase();
  const country = (address.country ?? 'US').trim().toUpperCase();

  if (country === 'US') {
    if (!stateUpper || stateUpper.length !== 2) {
      errors.push('State must be a 2-letter US state code');
    } else if (!US_STATES.has(stateUpper)) {
      errors.push(`"${stateUpper}" is not a valid US state code`);
    }

    if (!address.zip || !/^\d{5}(-\d{4})?$/.test(address.zip.trim())) {
      errors.push('ZIP code must be in format 12345 or 12345-6789');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const normalized = normalizeAddress(address);
  let suggestions: { city: string; state: string; stateAbbr: string }[] | undefined;

  // ZIP cross-reference (US only)
  if (country === 'US') {
    const places = await lookupZip(normalized.zip.slice(0, 5));

    if (places === null) {
      errors.push(`ZIP code ${normalized.zip} was not found`);
      return { valid: false, errors, warnings };
    }

    if (places !== undefined && places.length > 0) {
      const inputCity = normalized.city.toLowerCase();
      const inputState = normalized.state.toUpperCase();

      const cityMatch = places.some(
        (p) => p['place name'].toLowerCase() === inputCity && p['state abbreviation'] === inputState
      );

      if (!cityMatch) {
        const stateMatch = places.find((p) => p['state abbreviation'] === inputState);
        const firstMatch = places[0]!;

        if (!stateMatch) {
          warnings.push(
            `ZIP ${normalized.zip} is associated with ${firstMatch['state abbreviation']}, not ${inputState}`
          );
        } else {
          warnings.push(
            `ZIP ${normalized.zip} is typically associated with ${firstMatch['place name']}, not ${normalized.city}`
          );
        }

        suggestions = places.map((p) => ({
          city: p['place name'],
          state: p.state,
          stateAbbr: p['state abbreviation'],
        }));
      }
    }
    // places === undefined means API was down — skip cross-reference silently
  }

  return {
    valid: true,
    normalized,
    suggestions,
    errors,
    warnings,
  };
}
