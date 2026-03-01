/**
 * Donation Types
 *
 * TypeScript interfaces and types for the donations module.
 */

// TODO: Import from @dl/shared/types when available
export interface Donation {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface DonationFilters {
  search?: string;
  createdAfter?: Date;
  createdBefore?: Date;
}
