/**
 * Organization Types
 *
 * TypeScript interfaces and types for the organizations module.
 */

// TODO: Import from @dl/shared/types when available
export interface Organization {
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

export interface OrganizationFilters {
  search?: string;
  createdAfter?: Date;
  createdBefore?: Date;
}
