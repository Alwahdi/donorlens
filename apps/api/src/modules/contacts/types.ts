/**
 * Contact / Donor Types
 */

export type DonorStatus = 'active' | 'lapsed' | 'prospect' | 'inactive';

export interface Contact {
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
  lastGiftDate: Date | null;
  notes: string | null;
  tags: string[];
  customFields: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface ContactFilters {
  search?: string;
  donorStatus?: DonorStatus;
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
}
