import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  formRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    findPublicBySlug: vi.fn(),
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
  ConflictError: class ConflictError extends Error {
    constructor(m: string) {
      super(m);
      this.name = 'ConflictError';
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
      const pgError = Object.assign(new Error('unique violation'), { code: '23505' });
      mockRepo.create.mockRejectedValueOnce(pgError).mockResolvedValueOnce(mockForm);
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
      const result = await service.getPublicForm('test-org', 'donation-form');
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        'form:public:test-org:donation-form',
        expect.any(Function),
        300
      );
    });
  });

  describe('trackView', () => {
    it('increments view count when form exists', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue(mockForm);
      mockRepo.incrementViewCount.mockResolvedValue(undefined);
      await service.trackView('test-org', 'donation-form');
      expect(mockRepo.incrementViewCount).toHaveBeenCalledWith(FORM_ID);
    });

    it('does nothing when form not found', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue(null);
      await service.trackView('test-org', 'nonexistent');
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
      expect(result.hostedUrl).toBe(`https://app.example.com/f/${ORG_ID}/donation-form`);
      expect(result.iframe).toContain('iframe');
      expect(result.iframe).toContain(`/embed/${ORG_ID}/donation-form`);
    });

    it('includes width and height attributes', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      const result = await service.getEmbedCode(ORG_ID, FORM_ID);
      expect(result.iframe).toContain('width="100%"');
      expect(result.iframe).toContain('height="600"');
    });
  });

  describe('submitForm', () => {
    const mockMeta = {
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
      referrer: 'https://example.com',
      utmSource: 'newsletter',
      utmMedium: 'email',
      utmCampaign: 'spring',
    };

    it('submits form and increments submission count', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue({
        ...mockForm,
        id: FORM_ID,
        organization_id: ORG_ID,
      });
      mockRepo.createSubmission.mockResolvedValue({ id: 'sub-1' });
      mockRepo.incrementSubmissionCount.mockResolvedValue(undefined);

      const result = await service.submitForm(
        'test-org',
        'donation-form',
        { fields: { name: 'John' } } as any,
        mockMeta
      );

      expect(result.submissionId).toBe('sub-1');
      expect(result.contactId).toBeNull();
      expect(mockRepo.createSubmission).toHaveBeenCalledWith(
        expect.objectContaining({
          form_id: FORM_ID,
          organization_id: ORG_ID,
          payment_status: 'none',
          ip_address: '127.0.0.1',
          utm_source: 'newsletter',
        })
      );
      expect(mockRepo.incrementSubmissionCount).toHaveBeenCalledWith(FORM_ID);
    });

    it('throws when form not found by slug', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue(null);
      await expect(
        service.submitForm('test-org', 'nonexistent', { fields: {} } as any, mockMeta)
      ).rejects.toThrow('Form not found');
    });

    it('sets payment_status to pending when amountCents provided', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue({
        ...mockForm,
        id: FORM_ID,
        organization_id: ORG_ID,
      });
      mockRepo.createSubmission.mockResolvedValue({ id: 'sub-2' });
      mockRepo.incrementSubmissionCount.mockResolvedValue(undefined);

      await service.submitForm(
        'test-org',
        'donation-form',
        { fields: {}, amountCents: 5000 } as any,
        mockMeta
      );

      expect(mockRepo.createSubmission).toHaveBeenCalledWith(
        expect.objectContaining({
          payment_status: 'pending',
          amount_cents: 5000,
        })
      );
    });

    it('looks up existing contact by donorEmail', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue({
        ...mockForm,
        id: FORM_ID,
        organization_id: ORG_ID,
      });

      // Mock the db.selectFrom chain for contact lookup
      const { db } = await import('../../../infrastructure/database/kysely.js');
      const mockDbSelect = db.selectFrom as ReturnType<typeof vi.fn>;
      const chain = mockDbSelect.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ id: 'contact-existing' }),
      });

      mockRepo.createSubmission.mockResolvedValue({ id: 'sub-3' });
      mockRepo.incrementSubmissionCount.mockResolvedValue(undefined);

      const result = await service.submitForm(
        'test-org',
        'donation-form',
        { fields: {}, donorEmail: 'john@example.com' } as any,
        mockMeta
      );

      expect(result.contactId).toBe('contact-existing');
    });

    it('handles missing meta fields gracefully', async () => {
      mockRepo.findPublicBySlug.mockResolvedValue({
        ...mockForm,
        id: FORM_ID,
        organization_id: ORG_ID,
      });
      mockRepo.createSubmission.mockResolvedValue({ id: 'sub-4' });
      mockRepo.incrementSubmissionCount.mockResolvedValue(undefined);

      await service.submitForm('test-org', 'donation-form', { fields: {} } as any, {});

      expect(mockRepo.createSubmission).toHaveBeenCalledWith(
        expect.objectContaining({
          ip_address: null,
          user_agent: null,
          referrer: null,
          utm_source: null,
          utm_medium: null,
          utm_campaign: null,
        })
      );
    });
  });

  describe('updateForm - field mapping', () => {
    it('maps all update fields correctly', async () => {
      mockRepo.findById.mockResolvedValue(mockForm);
      mockRepo.update.mockResolvedValue({ ...mockForm, name: 'Updated' });
      mockCache.delete.mockResolvedValue(undefined);

      await service.updateForm(
        ORG_ID,
        FORM_ID,
        {
          name: 'Updated',
          description: 'Desc',
          status: 'active',
          fields: [{ id: 'f1', type: 'text', label: 'Name', required: true }],
          settings: { allowRecurring: true },
          branding: { primaryColor: '#000' },
          campaignId: 'camp-1',
          eventId: 'evt-1',
        } as any,
        USER_ID
      );

      expect(mockRepo.update).toHaveBeenCalledWith(
        FORM_ID,
        ORG_ID,
        expect.objectContaining({
          name: 'Updated',
          description: 'Desc',
          status: 'active',
          fields: expect.any(String),
          settings: expect.any(String),
          branding: expect.any(String),
          campaign_id: 'camp-1',
          event_id: 'evt-1',
          updated_by: USER_ID,
        })
      );
    });
  });

  describe('createForm - slug generation', () => {
    it('handles special characters in name', async () => {
      mockRepo.create.mockResolvedValue(mockForm);

      await service.createForm(
        ORG_ID,
        { name: 'My Form! @#$%', type: 'donation', fields: [], settings: {}, branding: {} } as any,
        USER_ID
      );

      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ slug: 'my-form-' }));
    });

    it('handles multiple slug collisions', async () => {
      const pgError = Object.assign(new Error('unique violation'), { code: '23505' });
      mockRepo.create
        .mockRejectedValueOnce(pgError)
        .mockRejectedValueOnce(pgError)
        .mockResolvedValueOnce(mockForm);

      await service.createForm(
        ORG_ID,
        { name: 'Test', type: 'donation', fields: [], settings: {}, branding: {} } as any,
        USER_ID
      );

      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ slug: 'test-2' }));
    });
  });
});
