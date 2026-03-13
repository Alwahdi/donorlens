import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ContactService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/contact.repository.js', () => ({
  contactRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
  },
  ContactRepository: class {},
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

import { contactRepository } from '../repositories/contact.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = contactRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const CONTACT_ID = 'contact-test-789';

const mockContact = {
  id: CONTACT_ID,
  organizationId: ORG_ID,
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  donorStatus: 'active',
};

describe('ContactService', () => {
  let service: ContactService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ContactService(contactRepository as any);
  });

  // ---------------------------------------------------------------------------
  // listContacts
  // ---------------------------------------------------------------------------
  describe('listContacts', () => {
    it('returns cached result on cache hit', async () => {
      const page = { data: [mockContact], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      const result = await service.listContacts(ORG_ID, { page: 1, limit: 20 });

      expect(result).toEqual(page);
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`contacts:list:${ORG_ID}`),
        expect.any(Function),
        300
      );
    });

    it('calls repository on cache miss', async () => {
      const page = { data: [mockContact], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockImplementationOnce(async (_key: string, factory: () => Promise<any>) =>
        factory()
      );
      mockRepo.findPaginated.mockResolvedValueOnce(page);

      const result = await service.listContacts(ORG_ID, { page: 1, limit: 20 });

      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
      expect(result).toEqual(page);
    });

    it('passes filter params to repository', async () => {
      const filters = { page: 1, limit: 10, donorStatus: 'active', search: 'Jane' };
      const page = { data: [], pagination: { total: 0, page: 1, limit: 10 } };
      mockCache.getOrSet.mockImplementationOnce(async (_key: string, factory: () => Promise<any>) =>
        factory()
      );
      mockRepo.findPaginated.mockResolvedValueOnce(page);

      await service.listContacts(ORG_ID, filters as any);

      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, filters);
    });
  });

  // ---------------------------------------------------------------------------
  // getContact
  // ---------------------------------------------------------------------------
  describe('getContact', () => {
    it('returns contact when found and org matches', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockContact);

      const result = await service.getContact(ORG_ID, CONTACT_ID);

      expect(result).toEqual(mockContact);
      expect(mockRepo.findById).toHaveBeenCalledWith(CONTACT_ID);
    });

    it('throws NotFoundError when contact does not exist', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getContact(ORG_ID, CONTACT_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError when contact belongs to different org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockContact, organizationId: 'other-org' });

      await expect(service.getContact(ORG_ID, CONTACT_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError with CONTACT_NOT_FOUND code', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getContact(ORG_ID, CONTACT_ID)).rejects.toMatchObject({
        code: 'CONTACT_NOT_FOUND',
      });
    });
  });

  // ---------------------------------------------------------------------------
  // createContact
  // ---------------------------------------------------------------------------
  describe('createContact', () => {
    const createDto = {
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      donorStatus: 'prospect',
    };

    it('creates contact and returns it', async () => {
      mockRepo.create.mockResolvedValueOnce(mockContact);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      const result = await service.createContact(ORG_ID, createDto as any, USER_ID);

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: ORG_ID }),
        USER_ID
      );
      expect(result).toEqual(mockContact);
    });

    it('publishes contact.created event', async () => {
      mockRepo.create.mockResolvedValueOnce(mockContact);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      await service.createContact(ORG_ID, createDto as any, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith('contact.created', {
        contactId: CONTACT_ID,
        organizationId: ORG_ID,
        userId: USER_ID,
        data: mockContact,
      });
    });

    it('invalidates list cache after create', async () => {
      mockRepo.create.mockResolvedValueOnce(mockContact);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      await service.createContact(ORG_ID, createDto as any, USER_ID);

      expect(mockCache.deletePattern).toHaveBeenCalledWith(
        expect.stringContaining(`contacts:list:${ORG_ID}`)
      );
    });
  });

  // ---------------------------------------------------------------------------
  // updateContact
  // ---------------------------------------------------------------------------
  describe('updateContact', () => {
    const updateDto = { firstName: 'Janet', email: 'janet@example.com' };

    it('updates and returns the contact', async () => {
      const updated = { ...mockContact, firstName: 'Janet' };
      mockRepo.findById.mockResolvedValueOnce(mockContact);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      const result = await service.updateContact(ORG_ID, CONTACT_ID, updateDto as any, USER_ID);

      expect(mockRepo.update).toHaveBeenCalledWith(CONTACT_ID, expect.anything(), USER_ID);
      expect(result).toEqual(updated);
    });

    it('throws NotFoundError when contact not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(
        service.updateContact(ORG_ID, CONTACT_ID, updateDto as any, USER_ID)
      ).rejects.toThrow(NotFoundError);
    });

    it('publishes contact.updated event with before/after', async () => {
      const updated = { ...mockContact, firstName: 'Janet' };
      mockRepo.findById.mockResolvedValueOnce(mockContact);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      await service.updateContact(ORG_ID, CONTACT_ID, updateDto as any, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'contact.updated',
        expect.objectContaining({
          before: mockContact,
          after: updated,
        })
      );
    });
  });

  // ---------------------------------------------------------------------------
  // deleteContact
  // ---------------------------------------------------------------------------
  describe('deleteContact', () => {
    it('soft-deletes contact and publishes event', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockContact);
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValueOnce(undefined);

      await service.deleteContact(ORG_ID, CONTACT_ID, USER_ID);

      expect(mockRepo.softDelete).toHaveBeenCalledWith(CONTACT_ID, USER_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'contact.deleted',
        expect.objectContaining({
          contactId: CONTACT_ID,
          organizationId: ORG_ID,
        })
      );
    });

    it('throws NotFoundError when contact not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.deleteContact(ORG_ID, CONTACT_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });

    it('throws NotFoundError when softDelete returns false', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockContact);
      mockRepo.softDelete.mockResolvedValueOnce(false);

      await expect(service.deleteContact(ORG_ID, CONTACT_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });

    it('throws NotFoundError when contact belongs to wrong org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockContact, organizationId: 'wrong-org' });

      await expect(service.deleteContact(ORG_ID, CONTACT_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });
});
