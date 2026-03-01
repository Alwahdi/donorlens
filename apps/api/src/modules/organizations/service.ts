import {
  OrganizationRepository,
  organizationRepository,
} from './repositories/organization.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, ConflictError } from '../../infrastructure/errors/index.js';
import type {
  CreateOrganizationDto,
  UpdateOrganizationDto,
  OrganizationFiltersDto,
} from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

/**
 * Organization Service
 *
 * Business logic for organizations management.
 *
 * Enterprise features:
 * - Multi-layer caching (L1 + L2)
 * - Domain event publishing
 * - Tenant isolation validation
 * - Soft deletes
 */
export class OrganizationService {
  constructor(private readonly repository: OrganizationRepository = organizationRepository) {}

  /**
   * List organizations with pagination and filters
   */
  async listOrganizations(
    organizationId: string,
    filters: OrganizationFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `organizations:list:${organizationId}:${JSON.stringify(filters)}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300 // 5 minutes
    );
  }

  /**
   * Get single organization by ID
   */
  async getOrganization(organizationId: string): Promise<any> {
    const organization = await this.repository.findById(organizationId);

    if (!organization) {
      throw new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND');
    }

    return organization;
  }

  /**
   * Create new organization
   */
  async createOrganization(
    organizationId: string,
    data: CreateOrganizationDto,
    userId: string
  ): Promise<any> {
    // TODO: Add business validation here
    // Example: Check for duplicates, validate relationships, etc.

    const organization = await this.repository.create(
      {
        ...data,
        organization_id: organizationId,
      } as any,
      userId
    );

    // Publish domain event
    await eventBus.publish('organization.created', {
      organizationId: organization.id,
      parentOrganizationId: organizationId,
      userId,
      data: organization,
    });

    await this.invalidateListCache(organizationId);
    return organization;
  }

  /**
   * Update organization
   */
  async updateOrganization(
    organizationId: string,
    data: UpdateOrganizationDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getOrganization(organizationId);

    const updated = await this.repository.update(organizationId, data as any, userId);

    if (!updated) {
      throw new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('organization.updated', {
      organizationId: updated.id,
      parentOrganizationId: organizationId,
      userId,
      before: existing,
      after: updated,
      changes: data,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  /**
   * Delete organization (soft delete)
   */
  async deleteOrganization(organizationId: string, userId: string): Promise<void> {
    const existing = await this.getOrganization(organizationId);

    const deleted = await this.repository.softDelete(organizationId, userId);
    if (!deleted) {
      throw new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('organization.deleted', {
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private async invalidateListCache(organizationId: string): Promise<void> {
    const pattern = `organizations:list:${organizationId}:*`;
    await (cache as any).deletePattern?.(pattern);
  }
}

// =============================================================================
// Singleton Export
// =============================================================================

export const organizationService = new OrganizationService();
