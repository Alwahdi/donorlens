const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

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

export const addressApi = {
  validate: async (address: AddressInput): Promise<{ data: AddressValidationResult }> => {
    const csrf = getCsrfToken();
    const res = await fetch(`${API_BASE_URL}/api/address/validate`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'x-csrf-token': csrf } : {}),
      },
      body: JSON.stringify(address),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.message || err.error || 'Address validation failed');
    }

    return res.json();
  },
};
