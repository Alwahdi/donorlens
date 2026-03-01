export type DonorStatus = 'active' | 'lapsed' | 'prospect' | 'inactive';

/**
 * Donor shape as returned by the API (camelCase — CamelCasePlugin is active)
 */
export interface Donor {
  id: string;
  organizationId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  donorStatus: DonorStatus;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate: string | null;
  notes: string | null;
  tags: string[];
  customFields: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDonorInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  donorStatus?: DonorStatus;
  notes?: string;
  tags?: string[];
  customFields?: Record<string, any>;
}

export interface UpdateDonorInput extends Partial<CreateDonorInput> {
  totalGiven?: number;
  totalGifts?: number;
  lastGiftDate?: string | null;
}

export interface DonorListFilters {
  page?: number;
  limit?: number;
  search?: string;
  donorStatus?: DonorStatus;
  tag?: string;
}

export interface DonorListResponse {
  donors: Donor[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
