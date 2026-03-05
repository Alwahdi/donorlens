import type { ImportFieldDef, EntityType, EntityTypeDetection } from './types.js';

const contactFields: ImportFieldDef[] = [
  { key: 'fullName', label: 'Full Name', required: false, type: 'string', aliases: ['full_name', 'name', 'donor_name', 'constituent_name', 'contact_name', 'display_name'], virtual: true },
  { key: 'firstName', label: 'First Name', required: false, type: 'string', aliases: ['first_name', 'fname', 'given name', 'given_name', 'first'] },
  { key: 'lastName', label: 'Last Name', required: false, type: 'string', aliases: ['last_name', 'lname', 'surname', 'family name', 'family_name', 'last'] },
  { key: 'email', label: 'Email', required: true, type: 'email', aliases: ['email_address', 'e-mail', 'mail', 'email address'] },
  { key: 'phone', label: 'Phone', required: false, type: 'string', aliases: ['phone_number', 'telephone', 'tel', 'mobile', 'cell'] },
  { key: 'addressLine1', label: 'Address Line 1', required: false, type: 'string', aliases: ['address_line_1', 'address1', 'address', 'street', 'street_address'] },
  { key: 'addressLine2', label: 'Address Line 2', required: false, type: 'string', aliases: ['address_line_2', 'address2', 'apt', 'suite', 'unit'] },
  { key: 'city', label: 'City', required: false, type: 'string', aliases: ['town', 'municipality'] },
  { key: 'state', label: 'State', required: false, type: 'string', aliases: ['province', 'region', 'state_province'] },
  { key: 'postalCode', label: 'Postal Code', required: false, type: 'string', aliases: ['postal_code', 'zip', 'zip_code', 'zipcode', 'postcode'] },
  { key: 'country', label: 'Country', required: false, type: 'string', aliases: ['country_code', 'nation'] },
  { key: 'donorStatus', label: 'Donor Status', required: false, type: 'enum', enumValues: ['active', 'lapsed', 'prospect', 'inactive'], aliases: ['donor_status', 'status'] },
  { key: 'notes', label: 'Notes', required: false, type: 'string', aliases: ['note', 'comments', 'comment', 'description'] },
  { key: 'tags', label: 'Tags', required: false, type: 'string', aliases: ['tag', 'categories', 'labels'] },
];

const donationFields: ImportFieldDef[] = [
  { key: 'contactEmail', label: 'Donor Email', required: true, type: 'email', aliases: ['email', 'donor_email', 'email_address'] },
  { key: 'amount', label: 'Amount', required: true, type: 'number', aliases: ['donation_amount', 'gift_amount', 'gift', 'total', 'value'] },
  { key: 'currency', label: 'Currency', required: false, type: 'string', aliases: ['currency_code'] },
  { key: 'donationDate', label: 'Donation Date', required: false, type: 'date', aliases: ['donation_date', 'date', 'gift_date', 'received_date'] },
  { key: 'campaignName', label: 'Campaign', required: false, type: 'string', aliases: ['campaign', 'fund', 'fund_name', 'campaign_name'] },
  { key: 'paymentMethod', label: 'Payment Method', required: false, type: 'string', aliases: ['payment_method', 'method', 'payment_type'] },
  { key: 'notes', label: 'Notes', required: false, type: 'string', aliases: ['note', 'comments', 'memo'] },
  { key: 'isRecurring', label: 'Recurring', required: false, type: 'enum', enumValues: ['true', 'false', 'yes', 'no'], aliases: ['recurring', 'is_recurring'] },
];

const campaignFields: ImportFieldDef[] = [
  { key: 'name', label: 'Name', required: true, type: 'string', aliases: ['campaign_name', 'title'] },
  { key: 'description', label: 'Description', required: false, type: 'string', aliases: ['desc', 'details', 'summary'] },
  { key: 'type', label: 'Type', required: false, type: 'enum', enumValues: ['fundraising', 'awareness', 'event', 'capital', 'annual', 'other'], aliases: ['campaign_type'] },
  { key: 'goalAmount', label: 'Goal Amount', required: false, type: 'number', aliases: ['goal_amount', 'goal', 'target', 'target_amount'] },
  { key: 'startDate', label: 'Start Date', required: false, type: 'date', aliases: ['start_date', 'start', 'begin_date'] },
  { key: 'endDate', label: 'End Date', required: false, type: 'date', aliases: ['end_date', 'end', 'finish_date'] },
  { key: 'status', label: 'Status', required: false, type: 'enum', enumValues: ['draft', 'active', 'paused', 'completed', 'cancelled'], aliases: ['campaign_status'] },
];

const eventFields: ImportFieldDef[] = [
  { key: 'name', label: 'Name', required: true, type: 'string', aliases: ['event_name', 'title'] },
  { key: 'description', label: 'Description', required: false, type: 'string', aliases: ['desc', 'details', 'summary'] },
  { key: 'type', label: 'Type', required: false, type: 'enum', enumValues: ['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other'], aliases: ['event_type'] },
  { key: 'startDate', label: 'Start Date', required: true, type: 'date', aliases: ['start_date', 'date', 'event_date'] },
  { key: 'endDate', label: 'End Date', required: false, type: 'date', aliases: ['end_date', 'end'] },
  { key: 'venueName', label: 'Venue Name', required: false, type: 'string', aliases: ['venue_name', 'venue', 'location'] },
  { key: 'venueAddress', label: 'Venue Address', required: false, type: 'string', aliases: ['venue_address', 'address'] },
  { key: 'capacity', label: 'Capacity', required: false, type: 'number', aliases: ['max_capacity', 'max_attendees'] },
  { key: 'isVirtual', label: 'Virtual', required: false, type: 'enum', enumValues: ['true', 'false', 'yes', 'no'], aliases: ['is_virtual', 'virtual', 'online'] },
  { key: 'virtualUrl', label: 'Virtual URL', required: false, type: 'string', aliases: ['virtual_url', 'meeting_url', 'link'] },
];

export const fieldMaps: Record<EntityType, ImportFieldDef[]> = {
  contacts: contactFields,
  donations: donationFields,
  campaigns: campaignFields,
  events: eventFields,
};

export function autoDetectMapping(
  headers: string[],
  entityType: EntityType
): Record<string, string> {
  const fields = fieldMaps[entityType];
  const mapping: Record<string, string> = {};

  for (const header of headers) {
    const normalized = header.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_');

    for (const field of fields) {
      if (mapping[header]) break;

      // Exact key match
      if (normalized === field.key.toLowerCase()) {
        mapping[header] = field.key;
        break;
      }

      // Alias match
      for (const alias of field.aliases) {
        if (normalized === alias.replace(/[^a-z0-9_]/g, '_')) {
          mapping[header] = field.key;
          break;
        }
      }
    }
  }

  return mapping;
}

export function detectEntityTypeFromHeaders(
  headers: string[],
  sampleRows?: Record<string, string>[]
): EntityTypeDetection {
  const normalized = headers.map((h) => h.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_'));
  const scores: Record<EntityType, number> = { contacts: 0, donations: 0, campaigns: 0, events: 0 };

  for (const entityType of Object.keys(fieldMaps) as EntityType[]) {
    const fields = fieldMaps[entityType];
    for (const norm of normalized) {
      for (const field of fields) {
        if (norm === field.key.toLowerCase()) {
          scores[entityType] += field.required ? 3 : 1;
          break;
        }
        for (const alias of field.aliases) {
          if (norm === alias.replace(/[^a-z0-9_]/g, '_')) {
            scores[entityType] += field.required ? 3 : 1;
            break;
          }
        }
      }
    }
  }

  // Boost scores based on discriminating header patterns
  const headerStr = normalized.join(' ');
  if (/amount|gift|donation_amount|gift_amount|total_given/.test(headerStr)) scores.donations += 5;
  if (/donor_email|donor_name|contact_email/.test(headerStr)) scores.donations += 3;
  if (/is_recurring|recurring|payment_method/.test(headerStr)) scores.donations += 4;
  if (/first_?name|last_?name|full_?name|phone|email/.test(headerStr)) scores.contacts += 3;
  if (/donor_status|address_?line|postal_?code|zip/.test(headerStr)) scores.contacts += 4;
  if (/goal_?amount|campaign_?name|campaign_?type/.test(headerStr)) scores.campaigns += 5;
  if (/venue|capacity|is_virtual|virtual_url|event_?type|event_?name/.test(headerStr)) scores.events += 5;
  if (/start_?date|end_?date/.test(headerStr)) {
    scores.campaigns += 1;
    scores.events += 1;
  }

  // Check sample data for patterns (e.g., currency values suggest donations)
  if (sampleRows && sampleRows.length > 0) {
    const allValues = sampleRows.flatMap((r) => Object.values(r));
    const hasCurrencyValues = allValues.some((v) => /^\$?\d+[\d,.]*$/.test(v?.trim() || ''));
    const hasEmailLike = allValues.some((v) => /@/.test(v || ''));
    if (hasCurrencyValues && hasEmailLike) scores.donations += 2;
    else if (hasEmailLike && !hasCurrencyValues) scores.contacts += 2;
  }

  const sorted = (Object.entries(scores) as [EntityType, number][]).sort((a, b) => b[1] - a[1]);
  const [best, second] = sorted;
  const confidence = best![1] === 0 ? 0 : Math.min(1, best![1] / (best![1] + (second?.[1] || 0)));

  return {
    entityType: best![0],
    confidence,
    scores,
  };
}
