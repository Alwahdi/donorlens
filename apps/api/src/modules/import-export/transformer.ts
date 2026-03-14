import { parseFlexibleDate, parseCurrency, splitFullName } from './transforms.js';
import { parsePhoneNumberWithError, ParseError } from 'libphonenumber-js';
import type { TransformRule, TransformLogEntry } from './types.js';

const MAX_REGEX_LENGTH = 200;

export function applyTransformRules(
  rows: Record<string, string>[],
  rules: TransformRule[]
): { rows: Record<string, string>[]; transformLog: TransformLogEntry[] } {
  const sorted = [...rules].sort((a, b) => a.order - b.order);
  const transformLog: TransformLogEntry[] = [];
  const result = rows.map((row) => ({ ...row }));

  for (const rule of sorted) {
    const entry: TransformLogEntry = {
      ruleId: rule.id,
      rowsAffected: 0,
      fieldsTouched: [],
    };

    const target = rule.targetField || rule.sourceField;
    const handler = ruleHandlers[rule.type];
    if (!handler) {
      transformLog.push(entry);
      continue;
    }

    for (const row of result) {
      try {
        const changed = handler(row, rule);
        if (changed) {
          entry.rowsAffected++;
          if (!entry.fieldsTouched.includes(target)) {
            entry.fieldsTouched.push(target);
          }
        }
      } catch {
        // Skip this row for this rule on failure
      }
    }

    transformLog.push(entry);
  }

  return { rows: result, transformLog };
}

type RuleHandler = (row: Record<string, string>, rule: TransformRule) => boolean;

const ruleHandlers: Record<string, RuleHandler> = {
  value_map: handleValueMap,
  concatenate: handleConcatenate,
  split: handleSplit,
  date_normalize: handleDateNormalize,
  currency_clean: handleCurrencyClean,
  phone_normalize: handlePhoneNormalize,
  case_transform: handleCaseTransform,
  trim_whitespace: handleTrimWhitespace,
  regex_replace: handleRegexReplace,
  conditional_set: handleConditionalSet,
  default_value: handleDefaultValue,
  address_parse: handleAddressParse,
};

function handleValueMap(row: Record<string, string>, rule: TransformRule): boolean {
  const { mapping, caseSensitive } = rule.config as {
    mapping: Record<string, string>;
    caseSensitive?: boolean;
  };
  if (!mapping) return false;

  const source = row[rule.sourceField];
  if (source === undefined || source === null) return false;

  const target = rule.targetField || rule.sourceField;
  const lookup = caseSensitive ? source : source.toLowerCase();

  for (const [key, val] of Object.entries(mapping)) {
    const compare = caseSensitive ? key : key.toLowerCase();
    if (lookup === compare) {
      row[target] = val;
      return true;
    }
  }
  return false;
}

function handleConcatenate(row: Record<string, string>, rule: TransformRule): boolean {
  const { fields, separator = ' ' } = rule.config as {
    fields: string[];
    separator?: string;
  };
  if (!fields || fields.length === 0) return false;

  const target = rule.targetField || rule.sourceField;
  const parts = fields.map((f) => (row[f] ?? '').trim()).filter(Boolean);
  if (parts.length === 0) return false;

  const joined = parts.join(separator);
  if (row[target] === joined) return false;

  row[target] = joined;
  return true;
}

function handleSplit(row: Record<string, string>, rule: TransformRule): boolean {
  const { delimiter = ' ', targetFields } = rule.config as {
    delimiter?: string;
    targetFields: string[];
  };
  if (!targetFields || targetFields.length === 0) return false;

  const source = row[rule.sourceField];
  if (!source) return false;

  const isNameSplit =
    targetFields.length === 2 &&
    targetFields.some((f) => f.toLowerCase().includes('first')) &&
    targetFields.some((f) => f.toLowerCase().includes('last'));

  if (isNameSplit) {
    const split = splitFullName(source);
    if (!split) return false;
    const firstField = targetFields.find((f) => f.toLowerCase().includes('first'))!;
    const lastField = targetFields.find((f) => f.toLowerCase().includes('last'))!;
    row[firstField] = split.firstName;
    row[lastField] = split.lastName;
    return true;
  }

  const parts = source.split(delimiter);
  let changed = false;
  for (let i = 0; i < targetFields.length && i < parts.length; i++) {
    const val = parts[i]!.trim();
    if (row[targetFields[i]!] !== val) {
      row[targetFields[i]!] = val;
      changed = true;
    }
  }
  return changed;
}

function handleDateNormalize(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (!source || !source.trim()) return false;

  const parsed = parseFlexibleDate(source);
  if (!parsed) return false;

  const target = rule.targetField || rule.sourceField;
  const iso = parsed.toISOString();
  if (row[target] === iso) return false;

  row[target] = iso;
  return true;
}

function handleCurrencyClean(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (!source || !source.trim()) return false;

  let val = source.trim();
  const shorthand = val.match(/^([$\u20AC\u00A3\u00A5\u20B9]?\s*)([\d,.]+)\s*([kKmMbB])$/);
  if (shorthand) {
    const multipliers: Record<string, number> = { k: 1_000, m: 1_000_000, b: 1_000_000_000 };
    const num = parseCurrency(shorthand[2]!);
    const mult = multipliers[shorthand[3]!.toLowerCase()]!;
    if (num !== null) {
      const target = rule.targetField || rule.sourceField;
      const result = String(num * mult);
      if (row[target] === result) return false;
      row[target] = result;
      return true;
    }
  }

  const parsed = parseCurrency(val);
  if (parsed === null) return false;

  const target = rule.targetField || rule.sourceField;
  const result = String(parsed);
  if (row[target] === result) return false;

  row[target] = result;
  return true;
}

function handlePhoneNormalize(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (!source || !source.trim()) return false;

  const { defaultCountryCode = 'US' } = rule.config as { defaultCountryCode?: string };
  const target = rule.targetField || rule.sourceField;

  try {
    const phone = parsePhoneNumberWithError(source.trim(), defaultCountryCode as any);
    if (!phone.isValid()) return false;

    const e164 = phone.format('E.164');
    if (row[target] === e164) return false;

    row[target] = e164;
    return true;
  } catch (err) {
    if (err instanceof ParseError) return false;
    return false;
  }
}

function handleCaseTransform(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (!source) return false;

  const { case: caseType } = rule.config as { case: 'title' | 'upper' | 'lower' };
  const target = rule.targetField || rule.sourceField;
  let result: string;

  switch (caseType) {
    case 'upper':
      result = source.toUpperCase();
      break;
    case 'lower':
      result = source.toLowerCase();
      break;
    case 'title':
      result = source.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      );
      break;
    default:
      return false;
  }

  if (row[target] === result) return false;
  row[target] = result;
  return true;
}

function handleTrimWhitespace(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (source === undefined || source === null) return false;

  const target = rule.targetField || rule.sourceField;
  const trimmed = source.trim().replace(/\s{2,}/g, ' ');
  if (row[target] === trimmed) return false;

  row[target] = trimmed;
  return true;
}

function handleRegexReplace(row: Record<string, string>, rule: TransformRule): boolean {
  const { pattern, replacement, flags } = rule.config as {
    pattern: string;
    replacement: string;
    flags?: string;
  };
  if (!pattern || pattern.length > MAX_REGEX_LENGTH) return false;

  const source = row[rule.sourceField];
  if (!source) return false;

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags || 'g');
  } catch {
    return false;
  }

  const target = rule.targetField || rule.sourceField;
  const result = source.replace(regex, replacement ?? '');
  if (row[target] === result) return false;

  row[target] = result;
  return true;
}

function handleConditionalSet(row: Record<string, string>, rule: TransformRule): boolean {
  const { condition, setField, setValue } = rule.config as {
    condition: { field: string; operator: string; value: string };
    setField: string;
    setValue: string;
  };
  if (!condition || !setField) return false;

  const fieldVal = row[condition.field] ?? '';
  let matches = false;

  switch (condition.operator) {
    case 'eq':
      matches = fieldVal === condition.value;
      break;
    case 'contains':
      matches = fieldVal.includes(condition.value);
      break;
    case 'regex': {
      if (condition.value.length > MAX_REGEX_LENGTH) break;
      try {
        matches = new RegExp(condition.value).test(fieldVal);
      } catch {
        // Invalid regex
      }
      break;
    }
    case 'gt':
    case 'lt':
    case 'gte':
    case 'lte': {
      const numField = Number(fieldVal);
      const numCond = Number(condition.value);
      if (isNaN(numField) || isNaN(numCond)) break;
      if (condition.operator === 'gt') matches = numField > numCond;
      else if (condition.operator === 'lt') matches = numField < numCond;
      else if (condition.operator === 'gte') matches = numField >= numCond;
      else if (condition.operator === 'lte') matches = numField <= numCond;
      break;
    }
  }

  if (!matches) return false;

  if (row[setField] === setValue) return false;
  row[setField] = setValue;
  return true;
}

function handleDefaultValue(row: Record<string, string>, rule: TransformRule): boolean {
  const { value } = rule.config as { value: string };
  if (value === undefined || value === null) return false;

  const target = rule.targetField || rule.sourceField;
  const current = row[target];
  if (current !== undefined && current !== null && current.trim() !== '') return false;

  row[target] = value;
  return true;
}

const STREET_ABBREVS: Record<string, string> = {
  st: 'Street',
  'st.': 'Street',
  ave: 'Avenue',
  'ave.': 'Avenue',
  blvd: 'Boulevard',
  'blvd.': 'Boulevard',
  dr: 'Drive',
  'dr.': 'Drive',
  ln: 'Lane',
  'ln.': 'Lane',
  rd: 'Road',
  'rd.': 'Road',
  ct: 'Court',
  'ct.': 'Court',
  cir: 'Circle',
  'cir.': 'Circle',
  pl: 'Place',
  'pl.': 'Place',
  pkwy: 'Parkway',
  hwy: 'Highway',
  ter: 'Terrace',
  'ter.': 'Terrace',
  trl: 'Trail',
  'trl.': 'Trail',
  way: 'Way',
  sq: 'Square',
  'sq.': 'Square',
};

const US_STATE_ABBREVS: Record<string, string> = {
  al: 'AL',
  ak: 'AK',
  az: 'AZ',
  ar: 'AR',
  ca: 'CA',
  co: 'CO',
  ct: 'CT',
  de: 'DE',
  fl: 'FL',
  ga: 'GA',
  hi: 'HI',
  id: 'ID',
  il: 'IL',
  in: 'IN',
  ia: 'IA',
  ks: 'KS',
  ky: 'KY',
  la: 'LA',
  me: 'ME',
  md: 'MD',
  ma: 'MA',
  mi: 'MI',
  mn: 'MN',
  ms: 'MS',
  mo: 'MO',
  mt: 'MT',
  ne: 'NE',
  nv: 'NV',
  nh: 'NH',
  nj: 'NJ',
  nm: 'NM',
  ny: 'NY',
  nc: 'NC',
  nd: 'ND',
  oh: 'OH',
  ok: 'OK',
  or: 'OR',
  pa: 'PA',
  ri: 'RI',
  sc: 'SC',
  sd: 'SD',
  tn: 'TN',
  tx: 'TX',
  ut: 'UT',
  vt: 'VT',
  va: 'VA',
  wa: 'WA',
  wv: 'WV',
  wi: 'WI',
  wy: 'WY',
  dc: 'DC',
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new hampshire': 'NH',
  'new jersey': 'NJ',
  'new mexico': 'NM',
  'new york': 'NY',
  'north carolina': 'NC',
  'north dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode island': 'RI',
  'south carolina': 'SC',
  'south dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY',
};

function parseAddress(input: string): {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
} {
  if (!input || !input.trim()) return {};

  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const result: Record<string, string> = {};

  if (parts.length === 1) {
    // Try "123 Main St City ST 12345"
    const match = input.match(/^(.+?)\s+([A-Za-z\s]+?)\s+([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
    if (match) {
      result.street = match[1]!;
      result.city = match[2]!.trim();
      result.state = match[3]!;
      result.postalCode = match[4]!;
      return result;
    }
    result.street = input;
    return result;
  }

  // First part is usually the street
  result.street = parts[0]!;

  // Last part might be country or "State ZIP" or just ZIP
  const last = parts[parts.length - 1]!;
  const zipMatch = last.match(/^([A-Za-z\s]+?)\s+(\d{5}(?:-\d{4})?)$/);
  if (zipMatch) {
    const stateStr = zipMatch[1]!.trim().toLowerCase();
    result.state = US_STATE_ABBREVS[stateStr] ?? zipMatch[1]!.trim();
    result.postalCode = zipMatch[2]!;
    if (parts.length >= 3) result.city = parts[parts.length - 2]!;
  } else if (/^\d{5}(?:-\d{4})?$/.test(last)) {
    result.postalCode = last;
    if (parts.length >= 3) {
      const statePart = parts[parts.length - 2]!.trim().toLowerCase();
      result.state = US_STATE_ABBREVS[statePart] ?? parts[parts.length - 2]!.trim();
    }
    if (parts.length >= 4) result.city = parts[parts.length - 3]!;
  } else if (last.length === 2 && US_STATE_ABBREVS[last.toLowerCase()]) {
    result.state = US_STATE_ABBREVS[last.toLowerCase()]!;
    if (parts.length >= 3) result.city = parts[parts.length - 2]!;
  } else if (parts.length === 2) {
    result.city = last;
  } else if (parts.length >= 3) {
    result.city = parts[1]!;
    const stateStr = parts[2]!.trim().toLowerCase();
    result.state = US_STATE_ABBREVS[stateStr] ?? parts[2]!.trim();
    if (parts.length >= 4) {
      result.postalCode = parts[3]!.replace(/[^0-9-]/g, '');
    }
    if (parts.length >= 5) result.country = parts[4]!;
  }

  // Normalize street abbreviations
  if (result.street) {
    result.street = result.street.replace(/\b(\w+)$/i, (m) => {
      const abbr = STREET_ABBREVS[m.toLowerCase()];
      return abbr ?? m;
    });
  }

  return result;
}

function handleAddressParse(row: Record<string, string>, rule: TransformRule): boolean {
  const source = row[rule.sourceField];
  if (!source || !source.trim()) return false;

  const { targetFields } = rule.config as {
    targetFields?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };

  const parsed = parseAddress(source);
  if (Object.keys(parsed).length === 0) return false;

  let changed = false;
  const fields = targetFields ?? {
    street: 'addressLine1',
    city: 'city',
    state: 'state',
    postalCode: 'postalCode',
    country: 'country',
  };

  for (const [key, targetField] of Object.entries(fields)) {
    const value = parsed[key as keyof typeof parsed];
    if (value && targetField && row[targetField] !== value) {
      row[targetField] = value;
      changed = true;
    }
  }

  return changed;
}
