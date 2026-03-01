/**
 * Campaign Types
 *
 * TypeScript interfaces and types for the campaigns module.
 */

// TODO: Import from @dl/shared/types when available
export interface Campaign {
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

export interface CampaignFilters {
  search?: string;
  createdAfter?: Date;
  createdBefore?: Date;
}
