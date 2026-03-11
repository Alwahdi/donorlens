import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  formRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    incrementViewCount: vi.fn(),
    incrementSubmissionCount: vi.fn(),
    createSubmission: vi.fn(),
    getAnalytics: vi.fn(),
    findSubmissions: vi.fn(),
  },
  FormRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: { getOrSet: vi.fn(), delete: vi.fn() },
}));

vi.mock('../../../infrastructure/errors/index.js', () => ({
  NotFoundError: class NotFoundError extends Error {
    constructor(m: string) {
      super(m);
      this.name = 'NotFoundError';
    }
  },
  badRequest: (m: string) => {
    const e = new Error(m);
    (e as any).statusCode = 400;
    return e;
  },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {
    selectFrom: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      executeTakeFirst: vi.fn().mockResolvedValue(null),
    })),
  },
}));

vi.mock('../../../infrastructure/env.js', () => ({
  env: { FRONTEND_URL: 'https://app.example.com' },
}));

import { FormService } from '../service.js';
import { formRepository } from '../repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';

const mockRepo = formRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const FORM_ID = 'form-1';

const mockForm = {
  id: FORM_ID,
  organizationId: ORG_ID,
  name: 'Donation Form',
  slug: 'donation-form',
  type: 'donation',
  status: 'active',
  fields: '[]',
  settings: '{}',
  branding: '{}',
};

describe('FormService', () => {
  let service: FormService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new FormService(formRepository as any);
  });

  describe('listForms', () => {
    it('delegates to repository', async () => {
      mockRepo.findPaginated.mockResolvedValue({ data: [mockForm], pagination: { total: 1 } });
      const result = await service.listForms(ORG_ID, { page: 1, limit: 20 } as any);
      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
    });
  });

  describe('getForm', () => {
    it('returns form when found', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      const result = await service.getForm(ORG_ID, FORM_ID);
      expect(result).toEqual(mockForm);
    });

    it('throws NotFoundError when not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.getForm(ORG_ID, FORM_ID)).rejects.toThrow('Form not found');
    });
  });

  describe('createForm', () => {
    it('creates form with unique slug', async () => {
      mockRepo.findBySlug.mockResolvedValueOnce(null);
      mockRepo.create.mockResolvedValue(mockForm);
      const result = await service.createForm(
        ORG_ID,
        { name: 'Donation Form', type: 'donation', fields: [], settings: {}, branding: {} } as any,
        USER_ID
      );
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: ORG_ID, slug: 'donation-form', status: 'draft' })
      );
    });

    it('increments slug on collision', async () => {
      mockRepo.findBySlug.mockResolvedValueOnce({ id: 'existing' }).mockResolvedValueOnce(null);
      mockRepo.create.mockResolvedValue(mockForm);
      await service.createForm(
        ORG_ID,
        { name: 'Donation Form', type: 'donation', fields: [], settings: {}, branding: {} } as any,
        USER_ID
      );
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'donation-form-1' })
      );
    });
  });

  describe('updateForm', () => {
    it('updates form and invalidates cache', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      mockRepo.update.mockResolvedValue({ ...mockForm, name: 'Updated' });
      mockCache.delete.mockResolvedValue(undefined);
      const result = await service.updateForm(ORG_ID, FORM_ID, { name: 'Updated' } as any, USER_ID);
      expect(mockRepo.update).toHaveBeenCalledWith(
        FORM_ID,
        ORG_ID,
        expect.objectContaining({ name: 'Updated', updated_by: USER_ID })
      );
      expect(mockCache.delete).toHaveBeenCalledWith(`form:public:${mockForm.slug}`);
    });

    it('throws NotFoundError when form not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(
        service.updateForm(ORG_ID, FORM_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow('Form not found');
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      mockRepo.update.mockResolvedValue(null);
      await expect(
        service.updateForm(ORG_ID, FORM_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow('Form not found');
    });
  });

  describe('deleteForm', () => {
    it('soft deletes form', async () => {
      mockRepo.softDelete.mockResolvedValue(undefined);
      await service.deleteForm(ORG_ID, FORM_ID, USER_ID);
      expect(mockRepo.softDelete).toHaveBeenCalledWith(FORM_ID, ORG_ID, USER_ID);
    });
  });

  describe('cloneForm', () => {
    it('clones existing form with (Copy) suffix', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockForm);
      mockRepo.findBySlug.mockResolvedValueOnce(null);
      mockRepo.create.mockResolvedValue({
        ...mockForm,
        id: 'form-2',
        name: 'Donation Form (Copy)',
      });
      await service.cloneForm(ORG_ID, FORM_ID, USER_ID);
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Donation Form (Copy)' })
      );
    });

    it('throws when original not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.cloneForm(ORG_ID, FORM_ID, USER_ID)).rejects.toThrow('Form not found');
    });
  });

  describe('getPublicForm', () => {
    it('uses cache with 300s TTL', async () => {
      mockCache.getOrSet.mockResolvedValue(mockForm);
      const result = await service.getPublicForm('donation-form');
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        'form:public:donation-form',
        expect.any(Function),
        300
      );
    });
  });

  describe('trackView', () => {
    it('increments view count when form exists', async () => {
      mockRepo.findBySlug.mockResolvedValue(mockForm);
      mockRepo.incrementViewCount.mockResolvedValue(undefined);
      await service.trackView('donation-form');
      expect(mockRepo.incrementViewCount).toHaveBeenCalledWith(FORM_ID);
    });

    it('does nothing when form not found', async () => {
      mockRepo.findBySlug.mockResolvedValue(null);
      await service.trackView('nonexistent');
      expect(mockRepo.incrementViewCount).not.toHaveBeenCalled();
    });
  });

  describe('getFormAnalytics', () => {
    it('validates form exists then returns analytics', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      mockRepo.getAnalytics.mockResolvedValue({ views: 100, submissions: 10 });
      const result = await service.getFormAnalytics(ORG_ID, FORM_ID);
      expect(result).toEqual({ views: 100, submissions: 10 });
    });
  });

  describe('getFormSubmissions', () => {
    it('validates form then returns submissions', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      mockRepo.findSubmissions.mockResolvedValue({ data: [], pagination: {} });
      await service.getFormSubmissions(ORG_ID, FORM_ID, 1, 20);
      expect(mockRepo.findSubmissions).toHaveBeenCalledWith(FORM_ID, ORG_ID, 1, 20);
    });
  });

  describe('getEmbedCode', () => {
    it('returns iframe and hosted URL', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      const result = await service.getEmbedCode(ORG_ID, FORM_ID);
      expect(result.hostedUrl).toBe('https://app.example.com/f/donation-form');
      expect(result.iframe).toContain('iframe');
      expect(result.iframe).toContain('/embed/donation-form');
    });
  });
});
