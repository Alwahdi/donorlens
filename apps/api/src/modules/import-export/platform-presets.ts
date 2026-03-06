import type { EntityType } from './types.js';

export interface PlatformPreset {
  id: string;
  name: string;
  logo?: string;
  entityMappings: Partial<Record<EntityType, Record<string, string>>>;
}

const presets: PlatformPreset[] = [
  {
    id: 'flipcause',
    name: 'Flipcause',
    entityMappings: {
      contacts: {
        'full name': 'fullName',
        'first name': 'firstName',
        'middle name': 'middleName',
        'last name': 'lastName',
        'title': 'title',
        'suffix': 'suffix',
        'nick name': 'nickName',
        'formal name': 'fullName',
        'email': 'email',
        'secondary email': 'secondaryEmail',
        'business/organization name': 'organization',
        'address': 'addressLine1',
        'address 2': 'addressLine2',
        'city': 'city',
        'state/province': 'state',
        'postal code': 'postalCode',
        'country': 'country',
        'primary mobile number': 'phone',
        'primary home number': 'phone',
        'employer': 'employer',
        'position/title': 'jobTitle',
        'marital status': 'maritalStatus',
        'spouse name': 'spouseName',
        'birthdate': 'birthdate',
        'deceased': 'deceased',
        'pronoun': 'pronoun',
        'tags': 'tags',
        'communication notes': 'notes',
        'donation notes': 'notes',
      },
      donations: {
        'email': 'contactEmail',
        'first name': 'contactFirstName',
        'last name': 'contactLastName',
        'all time donation amount': 'amount',
        'last contribution date': 'donationDate',
      },
    },
  },
  {
    id: 'bloomerang',
    name: 'Bloomerang',
    entityMappings: {
      contacts: {
        'first name': 'firstName',
        'last name': 'lastName',
        'primary email': 'email',
        'primary phone': 'phone',
        'street address': 'addressLine1',
        'city': 'city',
        'state': 'state',
        'zip': 'postalCode',
        'status': 'donorStatus',
        'notes': 'notes',
      },
      donations: {
        'email': 'contactEmail',
        'amount': 'amount',
        'date': 'donationDate',
        'fund': 'campaignName',
        'payment method': 'paymentMethod',
        'note': 'notes',
      },
    },
  },
  {
    id: 'donorperfect',
    name: 'DonorPerfect',
    entityMappings: {
      contacts: {
        'first_name': 'firstName',
        'last_name': 'lastName',
        'email': 'email',
        'home_phone': 'phone',
        'address': 'addressLine1',
        'city': 'city',
        'state': 'state',
        'zip': 'postalCode',
        'country': 'country',
        'donor_status': 'donorStatus',
        'narrative': 'notes',
      },
      donations: {
        'email': 'contactEmail',
        'gift_amount': 'amount',
        'gift_date': 'donationDate',
        'gl_code': 'campaignName',
        'pay_method': 'paymentMethod',
        'gift_narrative': 'notes',
        'record_type': 'isRecurring',
      },
    },
  },
  {
    id: 'kindful',
    name: 'Kindful',
    entityMappings: {
      contacts: {
        'first name': 'firstName',
        'last name': 'lastName',
        'email address': 'email',
        'phone number': 'phone',
        'address line 1': 'addressLine1',
        'address line 2': 'addressLine2',
        'city': 'city',
        'state/province': 'state',
        'zip/postal code': 'postalCode',
        'country': 'country',
        'notes': 'notes',
        'tags': 'tags',
      },
      donations: {
        'donor email': 'contactEmail',
        'amount': 'amount',
        'currency': 'currency',
        'transaction date': 'donationDate',
        'campaign': 'campaignName',
        'payment type': 'paymentMethod',
        'note': 'notes',
      },
    },
  },
  {
    id: 'little-green-light',
    name: 'Little Green Light',
    entityMappings: {
      contacts: {
        'first': 'firstName',
        'last': 'lastName',
        'email': 'email',
        'phone': 'phone',
        'street': 'addressLine1',
        'street2': 'addressLine2',
        'city': 'city',
        'state': 'state',
        'postal_code': 'postalCode',
        'country': 'country',
        'constituent_type': 'donorStatus',
      },
      donations: {
        'email': 'contactEmail',
        'gift_amount': 'amount',
        'gift_date': 'donationDate',
        'fund_name': 'campaignName',
        'payment_type': 'paymentMethod',
        'gift_note': 'notes',
      },
    },
  },
  {
    id: 'salesforce-npsp',
    name: 'Salesforce NPSP',
    entityMappings: {
      contacts: {
        'firstname': 'firstName',
        'lastname': 'lastName',
        'email': 'email',
        'phone': 'phone',
        'mailingstreet': 'addressLine1',
        'mailingcity': 'city',
        'mailingstate': 'state',
        'mailingpostalcode': 'postalCode',
        'mailingcountry': 'country',
        'description': 'notes',
      },
      donations: {
        'contact email': 'contactEmail',
        'amount': 'amount',
        'closedate': 'donationDate',
        'campaign name': 'campaignName',
        'payment_method__c': 'paymentMethod',
        'description': 'notes',
        'npe03__recurring_donation__c': 'isRecurring',
      },
    },
  },
  {
    id: 'everyaction',
    name: 'EveryAction',
    entityMappings: {
      contacts: {
        'firstname': 'firstName',
        'lastname': 'lastName',
        'emailaddress': 'email',
        'phonenumber': 'phone',
        'addressline1': 'addressLine1',
        'addressline2': 'addressLine2',
        'city': 'city',
        'stateprovince': 'state',
        'zippostalcode': 'postalCode',
        'country': 'country',
        'notes': 'notes',
      },
      donations: {
        'emailaddress': 'contactEmail',
        'amount': 'amount',
        'dateoffered': 'donationDate',
        'designationname': 'campaignName',
        'onlinereferencenumber': 'paymentMethod',
        'note': 'notes',
      },
    },
  },
  {
    id: 'neon-crm',
    name: 'Neon CRM',
    entityMappings: {
      contacts: {
        'first name': 'firstName',
        'last name': 'lastName',
        'email 1': 'email',
        'phone 1': 'phone',
        'address line 1': 'addressLine1',
        'address line 2': 'addressLine2',
        'city': 'city',
        'state/province': 'state',
        'zip/postal code': 'postalCode',
        'country': 'country',
        'account type': 'donorStatus',
      },
      donations: {
        'email': 'contactEmail',
        'donation amount': 'amount',
        'donation date': 'donationDate',
        'campaign name': 'campaignName',
        'tender type': 'paymentMethod',
        'note': 'notes',
      },
    },
  },
  {
    id: 'network-for-good',
    name: 'Network for Good',
    entityMappings: {
      contacts: {
        'first name': 'firstName',
        'last name': 'lastName',
        'email': 'email',
        'phone': 'phone',
        'address 1': 'addressLine1',
        'address 2': 'addressLine2',
        'city': 'city',
        'state': 'state',
        'zip': 'postalCode',
        'country': 'country',
        'donor type': 'donorStatus',
      },
      donations: {
        'donor email': 'contactEmail',
        'gross amount': 'amount',
        'donation date': 'donationDate',
        'campaign': 'campaignName',
        'payment type': 'paymentMethod',
        'comments': 'notes',
        'is recurring': 'isRecurring',
      },
    },
  },
];

export function listPresets(): PlatformPreset[] {
  return presets;
}

export function getPresetMapping(
  presetId: string,
  entityType: EntityType
): Record<string, string> | null {
  const preset = presets.find((p) => p.id === presetId);
  if (!preset) return null;
  return preset.entityMappings[entityType] ?? null;
}
