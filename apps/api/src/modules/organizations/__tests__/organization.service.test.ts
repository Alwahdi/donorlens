import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrganizationService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/organization.repository.js', () => ({
  organizationRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
  },
  OrganizationRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    deletePattern: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

import { organizationRepository } from '../repositories/organization.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = organizationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';

const mockOrg = {
  id: ORG_ID,
  name: 'Test Nonprofit',
  slug: 'test-nonprofit',
  verificationStatus: 'verified',
};

describe('OrganizationService', () => {
  let service: OrganizationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new OrganizationService(organizationRepository as any);
  });

  describe('getOrganization', () => {
    it('returns organization by id', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockOrg);

      const result = await service.getOrganization(ORG_ID);

      expect(result).toEqual(mockOrg);
      expect(mockRepo.findById).toHaveBeenCalledWith(ORG_ID);
    });

    it('throws NotFoundError when not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getOrganization(ORG_ID)).rejects.toMatchObject({
        code: 'ORGANIZATION_NOT_FOUND',
      });
    });
  });

  describe('listOrganizations', () => {
    it('uses cache with 5-minute TTL', async () => {
      const page = { data: [mockOrg], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listOrganizations(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`organizations:list:${ORG_ID}`),
        expect.any(Function),
        300
      );
    });
  });

  describe('updateOrganization', () => {
    it('updates and publishes organization.updated event', async () => {
      const updated = { ...mockOrg, name: 'Updated Nonprofit' };
      mockRepo.findById.mockResolvedValueOnce(mockOrg);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.updateOrganization(
        ORG_ID,
        { name: 'Updated Nonprofit' } as any,
        USER_ID
      );

      expect(result).toEqual(updated);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.updated',
        expect.objectContaining({
          before: mockOrg,
          after: updated,
        })
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockOrg);
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(service.updateOrganization(ORG_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('deleteOrganization', () => {
    it('soft-deletes and publishes organization.deleted', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockOrg);
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.deleteOrganization(ORG_ID, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.deleted',
        expect.objectContaining({
          organizationId: ORG_ID,
          userId: USER_ID,
        })
      );
    });

    it('throws NotFoundError when org not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.deleteOrganization(ORG_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });
  });
});
